import { z } from "zod";
import { AppError } from "@/lib/errors";
import { clientIp, dayField, publicRoute, uuid } from "@/lib/api";
import { findSlots } from "@/lib/availability";
import { rateLimit } from "@/lib/auth";
import { getByToken } from "@/lib/bookings";
import { addDays } from "@/lib/time";

const Query = z.object({
  service: uuid.optional(), stylist: uuid.optional(), token: z.string().optional(), from: dayField, to: dayField,
});

/** Créneaux libres jour par jour. Avec `token`, ceux qui conviennent pour déplacer ce rendez-vous. */
export const GET = publicRoute(async ({ req, db, salon }) => {
  const p = Query.parse(Object.fromEntries(new URL(req.url).searchParams));
  await rateLimit(db, `slots:${clientIp(req)}`, 600, 5);
  const to = p.to > addDays(p.from, 45) ? addDays(p.from, 45) : p.to;
  const [{ revision }] = await db.query<{ revision: string }>("select revision::text from salons where id = $1", [salon.id]);

  if (p.token) {
    const a = await getByToken(db, p.token);
    if (!a) throw new AppError(404, "Rendez-vous introuvable.");
    const duration = Math.round((+new Date(a.ends_at) - +new Date(a.starts_at)) / 60_000);
    return { revision, days: await findSlots(db, salon, { duration, stylistIds: [a.stylist_id], from: p.from, to, ignoreAppointment: a.id }) };
  }
  const [service] = await db.query<{ duration_min: number }>("select duration_min from services where id = $1 and salon_id = $2 and active", [p.service ?? null, salon.id]);
  if (!service) throw new AppError(404, "Cette prestation n'est plus proposée.");
  const able = await db.query<{ id: string }>(
    `select st.id from stylists st join stylist_services ss on ss.stylist_id = st.id where ss.service_id = $1 and st.active`, [p.service]);
  const ids = able.map((r) => r.id).filter((id) => !p.stylist || id === p.stylist);
  return { revision, days: await findSlots(db, salon, { duration: service.duration_min, stylistIds: ids, from: p.from, to }) };
});
