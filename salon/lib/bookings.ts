import { randomUUID } from "node:crypto";
import { findSlots } from "./availability";
import type { Db, Q } from "./db";
import { queueEmail } from "./emails";
import { AppError } from "./errors";
import type { Status } from "./format";
import { getSalon } from "./salon";
import { toLocal } from "./time";
import type { Appointment, Salon } from "./types";

const taken = () => new AppError(409, "Ce créneau vient d'être réservé. Choisissez-en un autre.", "slot_taken");

export const APPOINTMENT_SELECT = `
  select a.id, a.stylist_id, s.name stylist_name, a.service_id, a.service_name, a.price_cents, a.starts_at, a.ends_at,
         a.status, a.comment, a.source, a.booked_name, a.booked_phone, a.created_at,
         c.id client_id, c.first_name, c.last_name, c.phone, c.email, c.notes
  from appointments a join stylists s on s.id = a.stylist_id join clients c on c.id = a.client_id`;

/** Verrouille les coiffeurs concernés, toujours dans le même ordre pour éviter les interblocages. */
async function lockStylists(q: Q, salonId: string, ids?: string[]) {
  return (await q.query<{ id: string }>(
    `select id from stylists where salon_id = $1 and ($2::text is null or id::text = any(string_to_array($2, ','))) order by id for update`,
    [salonId, ids ? ids.join(",") : null])).map((r) => r.id);
}

type ClientInput = { first_name: string; last_name: string; phone: string; email: string | null };

async function findOrCreateClient(q: Q, salonId: string, c: ClientInput) {
  if (c.email) {
    // Une réservation publique ne modifie pas une fiche existante : n'importe qui peut saisir l'e-mail d'un autre.
    const [row] = await q.query<{ id: string }>(
      `insert into clients (salon_id, first_name, last_name, phone, email) values ($1, $2, $3, $4, $5)
       on conflict (salon_id, lower(email)) where email is not null
       do update set phone = case when clients.phone = '' then excluded.phone else clients.phone end returning id`,
      [salonId, c.first_name, c.last_name, c.phone, c.email]);
    return row.id;
  }
  const [same] = await q.query<{ id: string }>(
    `select id from clients where salon_id = $1 and lower(first_name) = lower($2) and lower(last_name) = lower($3)
     and phone <> '' and regexp_replace(phone, '\\D', '', 'g') = regexp_replace($4, '\\D', '', 'g') limit 1`,
    [salonId, c.first_name, c.last_name, c.phone]);
  if (same) return same.id;
  const [row] = await q.query<{ id: string }>(
    "insert into clients (salon_id, first_name, last_name, phone) values ($1, $2, $3, $4) returning id",
    [salonId, c.first_name, c.last_name, c.phone]);
  return row.id;
}

export type PublicBooking = {
  requestId: string; serviceId: string; stylistId: string | null; start: string;
  firstName: string; lastName: string; phone: string; email: string; comment: string;
};

/**
 * Réservation en ligne. Trois protections successives contre la double réservation :
 * verrou sur le coiffeur, recalcul des disponibilités sous ce verrou, puis contrainte d'exclusion Postgres.
 */
export function createPublicBooking(db: Db, input: PublicBooking): Promise<{ token: string }> {
  return db.tx(async (q) => {
    const salon = await getSalon(q);
    const locked = await lockStylists(q, salon.id, input.stylistId ? [input.stylistId] : undefined);

    const [replay] = await q.query<{ manage_token: string }>("select manage_token from appointments where request_id = $1", [input.requestId]);
    if (replay) return { token: replay.manage_token };

    const [service] = await q.query<{ name: string; duration_min: number; price_cents: number }>(
      "select name, duration_min, price_cents from services where id = $1 and salon_id = $2 and active", [input.serviceId, salon.id]);
    if (!service) throw new AppError(404, "Cette prestation n'est plus proposée.");
    const able = (await q.query<{ id: string }>(
      `select st.id from stylists st join stylist_services ss on ss.stylist_id = st.id
       where ss.service_id = $1 and st.active and st.salon_id = $2`, [input.serviceId, salon.id])).map((r) => r.id);
    const candidates = able.filter((id) => locked.includes(id));
    if (!candidates.length) throw new AppError(404, "Ce coiffeur ne propose pas cette prestation.");

    const start = new Date(input.start);
    const { day } = toLocal(start, salon.timezone);
    const slots = await findSlots(q, salon, { duration: service.duration_min, stylistIds: candidates, from: day, to: day });
    const free = slots[day]?.find((s) => s.iso === start.toISOString())?.stylistIds;
    if (!free?.length) throw taken();

    const [{ n }] = await q.query<{ n: number }>(
      `select count(*)::int n from appointments a join clients c on c.id = a.client_id
       where a.salon_id = $1 and lower(c.email) = lower($2) and a.source = 'online' and a.status in ('pending', 'confirmed') and a.starts_at > now()`,
      [salon.id, input.email]);
    if (n >= 5) throw new AppError(409, "Vous avez déjà 5 rendez-vous à venir. Appelez le salon pour en ajouter un.", "too_many");

    // « Sans préférence » : le coiffeur le moins chargé ce jour-là.
    const load = await q.query<{ stylist_id: string; n: number }>(
      `select stylist_id, count(*)::int n from appointments where salon_id = $1 and status <> 'cancelled'
       and (starts_at at time zone $2)::date = $3::date group by stylist_id`, [salon.id, salon.timezone, day]);
    const busy = (id: string) => load.find((l) => l.stylist_id === id)?.n ?? 0;
    const stylistId = [...free].sort((a, b) => busy(a) - busy(b))[0];

    const clientId = await findOrCreateClient(q, salon.id, {
      first_name: input.firstName, last_name: input.lastName, phone: input.phone, email: input.email,
    });
    const end = new Date(+start + service.duration_min * 60_000);
    const [a] = await q.query<{ id: string; manage_token: string }>(
      `insert into appointments (salon_id, stylist_id, service_id, client_id, service_name, price_cents, starts_at, ends_at, busy_until,
         status, comment, booked_name, booked_phone, source, request_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'online', $14) returning id, manage_token`,
      [salon.id, stylistId, input.serviceId, clientId, service.name, service.price_cents, start.toISOString(), end.toISOString(),
        new Date(+end + salon.buffer_min * 60_000).toISOString(), salon.auto_confirm ? "confirmed" : "pending", input.comment,
        `${input.firstName} ${input.lastName}`.trim(), input.phone, input.requestId]);
    await queueEmail(q, salon, a.id, salon.auto_confirm ? "confirmation" : "pending");
    await queueEmail(q, salon, a.id, "salon_new");
    return { token: a.manage_token };
  });
}

export async function getByToken(q: Q, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const [a] = await q.query<Appointment>(`${APPOINTMENT_SELECT} where a.manage_token = $1`, [token]);
  return a ?? null;
}

/** Le client peut agir jusqu'à `cancel_hours` avant le rendez-vous. */
export function clientCanChange(salon: Salon, a: { status: Status; starts_at: string | Date }, now = Date.now()) {
  return (a.status === "pending" || a.status === "confirmed") && +new Date(a.starts_at) - now >= salon.cancel_hours * 3_600_000
    && +new Date(a.starts_at) > now;
}

async function lockByToken(q: Q, salon: Salon, token: string) {
  const found = await getByToken(q, token);
  if (!found) throw new AppError(404, "Rendez-vous introuvable.");
  await lockStylists(q, salon.id, [found.stylist_id]);
  const a = (await getByToken(q, token))!;
  if (!clientCanChange(salon, a)) {
    throw new AppError(409, `Ce rendez-vous ne peut plus être modifié en ligne. Appelez le salon${salon.phone ? ` au ${salon.phone}` : ""}.`, "too_late");
  }
  return a;
}

export function cancelByClient(db: Db, token: string) {
  return db.tx(async (q) => {
    const salon = await getSalon(q);
    const a = await lockByToken(q, salon, token);
    await q.query("update appointments set status = 'cancelled', cancelled_at = now(), cancelled_by = 'client' where id = $1", [a.id]);
    await queueEmail(q, salon, a.id, "cancelled");
    await queueEmail(q, salon, a.id, "salon_cancelled");
  });
}

export function rescheduleByClient(db: Db, token: string, startIso: string) {
  return db.tx(async (q) => {
    const salon = await getSalon(q);
    const a = await lockByToken(q, salon, token);
    const start = new Date(startIso);
    const minutes = Math.round((+new Date(a.ends_at) - +new Date(a.starts_at)) / 60_000);
    const { day } = toLocal(start, salon.timezone);
    const slots = await findSlots(q, salon, { duration: minutes, stylistIds: [a.stylist_id], from: day, to: day, ignoreAppointment: a.id });
    if (!slots[day]?.some((s) => s.iso === start.toISOString())) throw taken();
    const end = new Date(+start + minutes * 60_000);
    await q.query(
      `update appointments set starts_at = $2, ends_at = $3, busy_until = $4, status = $5, reminder_sent_at = null where id = $1`,
      [a.id, start.toISOString(), end.toISOString(), new Date(+end + salon.buffer_min * 60_000).toISOString(), salon.auto_confirm ? "confirmed" : "pending"]);
    await queueEmail(q, salon, a.id, "rescheduled");
    await queueEmail(q, salon, a.id, "salon_moved");
  });
}

export type AdminBooking = {
  stylist_id: string; service_id: string; start: string; duration_min?: number; status: Status; comment: string;
  client_id?: string | null; client?: ClientInput; notify: boolean;
};

/** Le salon peut réserver hors horaires, mais jamais par-dessus un autre rendez-vous ou un créneau bloqué. */
export function createAdminBooking(db: Db, input: AdminBooking): Promise<{ id: string }> {
  return db.tx(async (q) => {
    const salon = await getSalon(q);
    if (!(await lockStylists(q, salon.id, [input.stylist_id])).length) throw new AppError(404, "Coiffeur introuvable.");
    const [service] = await q.query<{ name: string; duration_min: number; price_cents: number }>(
      "select name, duration_min, price_cents from services where id = $1 and salon_id = $2", [input.service_id, salon.id]);
    if (!service) throw new AppError(404, "Prestation introuvable.");
    let clientId = input.client_id;
    if (clientId) {
      const [c] = await q.query("select id from clients where id = $1 and salon_id = $2", [clientId, salon.id]);
      if (!c) throw new AppError(404, "Client introuvable.");
    } else if (input.client) clientId = await findOrCreateClient(q, salon.id, input.client);
    else throw new AppError(422, "Choisissez un client ou créez sa fiche.");

    const start = new Date(input.start), end = new Date(+start + (input.duration_min ?? service.duration_min) * 60_000);
    const [a] = await q.query<{ id: string }>(
      `insert into appointments (salon_id, stylist_id, service_id, client_id, service_name, price_cents, starts_at, ends_at, busy_until, status, comment, source, request_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'admin', $12) returning id`,
      [salon.id, input.stylist_id, input.service_id, clientId, service.name, service.price_cents, start.toISOString(), end.toISOString(),
        new Date(+end + salon.buffer_min * 60_000).toISOString(), input.status, input.comment, randomUUID()]);
    if (input.notify && +start > Date.now() && (input.status === "confirmed" || input.status === "pending")) {
      await queueEmail(q, salon, a.id, input.status === "confirmed" ? "confirmation" : "pending");
    }
    return a;
  });
}

export type AdminPatch = {
  start?: string; duration_min?: number; stylist_id?: string; service_id?: string; status?: Status; comment?: string; notify?: boolean;
};

export function updateAdminBooking(db: Db, id: string, patch: AdminPatch) {
  return db.tx(async (q) => {
    const salon = await getSalon(q);
    const read = () => q.query<Appointment & { busy_until: string }>("select * from appointments where id = $1 and salon_id = $2", [id, salon.id]);
    const [before] = await read();
    if (!before) throw new AppError(404, "Rendez-vous introuvable.");
    const stylistId = patch.stylist_id ?? before.stylist_id;
    const locked = await lockStylists(q, salon.id, [...new Set([before.stylist_id, stylistId])]);
    if (!locked.includes(stylistId)) throw new AppError(404, "Coiffeur introuvable.");
    const [a] = await read();

    let { service_id, service_name, price_cents } = a;
    let minutes = Math.round((+new Date(a.ends_at) - +new Date(a.starts_at)) / 60_000);
    if (patch.service_id && patch.service_id !== a.service_id) {
      const [s] = await q.query<{ name: string; duration_min: number; price_cents: number }>(
        "select name, duration_min, price_cents from services where id = $1 and salon_id = $2", [patch.service_id, salon.id]);
      if (!s) throw new AppError(404, "Prestation introuvable.");
      service_id = patch.service_id; service_name = s.name; price_cents = s.price_cents; minutes = s.duration_min;
    }
    if (patch.duration_min) minutes = patch.duration_min;
    const start = new Date(patch.start ?? a.starts_at), end = new Date(+start + minutes * 60_000);
    const status = patch.status ?? a.status;
    const moved = +start !== +new Date(a.starts_at) || stylistId !== a.stylist_id;
    // Le battement n'est recalculé que si l'horaire change : modifier une note ne doit jamais créer de conflit.
    const busyUntil = moved || +end !== +new Date(a.ends_at) || (a.status === "cancelled" && status !== "cancelled")
      ? new Date(+end + salon.buffer_min * 60_000) : new Date(a.busy_until);
    await q.query(
      `update appointments set stylist_id = $2, service_id = $3, service_name = $4, price_cents = $5, starts_at = $6, ends_at = $7,
         busy_until = $8, status = $9, comment = $10,
         cancelled_at = case when $9 = 'cancelled' then coalesce(cancelled_at, now()) end,
         cancelled_by = case when $9 = 'cancelled' then coalesce(cancelled_by, 'salon') end,
         reminder_sent_at = case when $11::boolean then null else reminder_sent_at end
       where id = $1`,
      [id, stylistId, service_id, service_name, price_cents, start.toISOString(), end.toISOString(), busyUntil.toISOString(), status,
        patch.comment ?? a.comment, moved]);

    if (patch.notify !== false && +start > Date.now()) {
      if (status === "cancelled" && a.status !== "cancelled") await queueEmail(q, salon, id, "cancelled");
      else if (status === "confirmed" && a.status === "pending") await queueEmail(q, salon, id, "accepted");
      else if (moved && (status === "confirmed" || status === "pending")) await queueEmail(q, salon, id, "rescheduled");
    }
  });
}

/** Tâches périodiques : rappels dus et passage automatique en « terminé ». Peut être relancée sans risque de doublon. */
export async function runMaintenance(db: Db) {
  const salon = await getSalon(db);
  const due = await db.tx(async (q) => {
    const rows = await q.query<{ id: string }>(
      `update appointments set reminder_sent_at = now()
       where salon_id = $1 and status = 'confirmed' and reminder_sent_at is null and starts_at > now()
         and starts_at <= now() + make_interval(hours => $2::int)
         -- inutile de rappeler un rendez-vous pris il y a moins de deux heures
         and created_at < now() - interval '2 hours'
       returning id`, [salon.id, salon.reminder_hours]);
    for (const r of rows) await queueEmail(q, salon, r.id, "reminder");
    return rows.length;
  });
  const done = await db.query("update appointments set status = 'completed' where salon_id = $1 and status = 'confirmed' and ends_at < now() returning id", [salon.id]);
  await db.query("delete from rate_limits where reset_at < now() - interval '1 day'");
  return { reminders: due, completed: done.length };
}
