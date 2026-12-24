// Joués sur PGlite, et sur un vrai Postgres si TEST_DATABASE_URL pointe vers une base vide et jetable.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { findSlots } from "../lib/availability";
import { cancelByClient, createAdminBooking, createPublicBooking, rescheduleByClient, runMaintenance, updateAdminBooking } from "../lib/bookings";
import { migrate, openDb, type Db } from "../lib/db";
import { getSalon, listServices, listStylists } from "../lib/salon";
import { seed } from "../lib/seed";
import { addDays, today, toUtc, weekday } from "../lib/time";
import type { Salon, Service, Slot, Stylist } from "../lib/types";

const engines: [string, string | undefined][] = [["PGlite", undefined]];
if (process.env.TEST_DATABASE_URL) engines.push(["Postgres", process.env.TEST_DATABASE_URL]);

for (const [engine, url] of engines) describe(engine, () => {
  let db: Db, salon: Salon, service: Service, stylist: Stylist, day: string;

  const free = async (d = day): Promise<Slot[]> =>
    (await findSlots(db, salon, { duration: service.duration_min, stylistIds: [stylist.id], from: d, to: d }))[d] ?? [];
  const input = (start: string, n = 0, stylistId: string | null = stylist.id) => ({
    requestId: randomUUID(), serviceId: service.id, stylistId, start,
    firstName: "Test", lastName: `N${n}`, phone: "06 39 98 00 00", email: `t${n}-${randomUUID()}@example.com`, comment: "",
  });
  const code = (c: string) => (e: any) => e.code === c;
  const byToken = async (token: string) => (await db.query("select * from appointments where manage_token = $1", [token]))[0];

  before(async () => {
    db = await openDb({ url });
    await migrate(db);
    await seed(db);
    salon = await getSalon(db);
    service = (await listServices(db, salon.id)).find((s) => s.name === "Coupe courte")!;
    stylist = (await listStylists(db, salon.id))[0];
    await db.query("delete from time_off"); // les congés de démonstration pourraient couvrir les dates testées
    // Premier jeudi au-delà des rendez-vous de démonstration et hors congés
    day = addDays(today(salon.timezone), 23);
    while (weekday(day) !== 4) day = addDays(day, 1);
  });
  after(() => db.close());

  test("30 clients visent le même créneau : un seul l'obtient", async () => {
    const [slot] = await free();
    const results = await Promise.allSettled(Array.from({ length: 30 }, (_, i) => createPublicBooking(db, input(slot.iso, i))));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    for (const r of results) if (r.status === "rejected") assert.equal(r.reason.code, "slot_taken");
    assert.ok(!(await free()).some((s) => s.iso === slot.iso));
  });

  test("créneaux qui se chevauchent sans être identiques", async () => {
    const slots = await free();
    const [a, b] = [slots[4], slots[5]];
    const r = await Promise.allSettled([createPublicBooking(db, input(a.iso)), createPublicBooking(db, input(b.iso))]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  });

  test("« sans préférence » : un rendez-vous par coiffeur disponible, pas plus", async () => {
    const ids = service.stylist_ids;
    const s = (await findSlots(db, salon, { duration: 30, stylistIds: ids, from: day, to: day }))[day].find((x) => x.stylistIds.length === 2)!;
    const r = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => createPublicBooking(db, input(s.iso, i, null))));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 2);
  });

  test("la base refuse un chevauchement même sans passer par l'application", async () => {
    const [a] = await db.query("select * from appointments where status <> 'cancelled' limit 1");
    await assert.rejects(db.query(
      `insert into appointments (salon_id, stylist_id, client_id, service_name, price_cents, starts_at, ends_at, busy_until)
       values ($1, $2, $3, 'x', 0, $4, $5, $5)`, [a.salon_id, a.stylist_id, a.client_id, a.starts_at.toISOString(), a.ends_at.toISOString()]), code("23P01"));
  });

  test("double envoi du même formulaire : un seul rendez-vous", async () => {
    const same = input((await free()).at(-1)!.iso);
    const [x, y] = await Promise.all([createPublicBooking(db, same), createPublicBooking(db, same)]);
    assert.equal(x.token, y.token);
  });

  test("refuse un horaire fermé, passé ou hors délai", async () => {
    let wed = day; while (weekday(wed) !== 3) wed = addDays(wed, 1);
    for (const iso of [toUtc(wed, 600, salon.timezone), toUtc(day, 7 * 60, salon.timezone), new Date(Date.now() - 86400000), toUtc(addDays(day, 364), 600, salon.timezone)])
      await assert.rejects(createPublicBooking(db, input(iso.toISOString())), code("slot_taken"));
  });

  test("une annulation rouvre le créneau, sauf s'il est bloqué", async () => {
    const slot = (await free())[0];
    const { token } = await createPublicBooking(db, input(slot.iso));
    await cancelByClient(db, token);
    assert.ok((await free()).some((s) => s.iso === slot.iso), "rouvert");
    const end = new Date(+new Date(slot.iso) + 30 * 60000).toISOString();
    const [b] = await db.query("insert into blocks (stylist_id, salon_id, starts_at, ends_at) values ($1, $2, $3, $4) returning id", [stylist.id, salon.id, slot.iso, end]);
    assert.ok(!(await free()).some((s) => s.iso === slot.iso), "bloqué");
    const appt = await byToken(token);
    await assert.rejects(updateAdminBooking(db, appt.id, { status: "confirmed" }), code("BLK01"));
    await db.query("delete from blocks where id = $1", [b.id]);
  });

  test("réserver et bloquer en même temps : l'un des deux échoue", async () => {
    const slot = (await free())[0];
    const end = new Date(+new Date(slot.iso) + 30 * 60000).toISOString();
    const r = await Promise.allSettled([
      createPublicBooking(db, input(slot.iso)),
      db.query("insert into blocks (stylist_id, salon_id, starts_at, ends_at) values ($1, $2, $3, $4)", [stylist.id, salon.id, slot.iso, end]),
    ]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  });

  test("déplacement par le client : ancien créneau libre, nouveau pris, e-mails en file", async () => {
    const slots = await free(), from = slots[0], to = slots.at(-1)!;
    const { token } = await createPublicBooking(db, input(from.iso));
    await rescheduleByClient(db, token, to.iso);
    const now = await free();
    assert.ok(now.some((s) => s.iso === from.iso) && !now.some((s) => s.iso === to.iso));
    const mails = await db.query("select kind from emails where appointment_id = $1 order by created_at", [(await byToken(token)).id]);
    assert.deepEqual(mails.map((m) => m.kind).sort(), ["confirmation", "rescheduled", "salon_moved", "salon_new"]);
  });

  test("délai d'annulation dépassé", async () => {
    const [a] = await db.query("select manage_token from appointments where status = 'completed' limit 1");
    await assert.rejects(cancelByClient(db, a.manage_token), code("too_late"));
  });

  test("congés et horaires exceptionnels priment sur la semaine type", async () => {
    const d = addDays(day, 7);
    const [t] = await db.query("insert into time_off (stylist_id, salon_id, first_day, last_day) values ($1, $2, $3, $3) returning id", [stylist.id, salon.id, d]);
    assert.equal((await free(d)).length, 0);
    await db.query("delete from time_off where id = $1", [t.id]);
    await db.query("insert into special_hours (stylist_id, salon_id, day, starts, ends) values ($1, $2, $3, '20:00', '21:00')", [stylist.id, salon.id, d]);
    const s = await free(d);
    if (s.length) assert.ok(s[0].time === "20:00" && s.at(-1)!.time === "20:30");
    else assert.fail("horaires exceptionnels ignorés");
  });

  test("le salon ne peut pas écraser un rendez-vous, mais peut réserver hors horaires", async () => {
    const mk = (start: string) => createAdminBooking(db, {
      stylist_id: stylist.id, service_id: service.id, start, status: "confirmed", comment: "", notify: false,
      client: { first_name: "Sans", last_name: "Mail", phone: "0639980001", email: null },
    });
    const early = toUtc(day, 7 * 60, salon.timezone).toISOString();
    const { id } = await mk(early);
    await assert.rejects(mk(early), code("23P01"));
    await updateAdminBooking(db, id, { status: "no_show" });
  });

  test("rappel envoyé une seule fois", async () => {
    const { token } = await createPublicBooking(db, input((await free())[0].iso));
    const { id } = await byToken(token);
    const soon = new Date(Date.now() + 20 * 3600000), end = new Date(+soon + 1800000);
    const [idle] = await db.query("insert into stylists (salon_id, name) values ($1, 'Remplaçante') returning id", [salon.id]);
    await db.query("update appointments set stylist_id = $4, starts_at = $2, ends_at = $3, busy_until = $3, created_at = now() - interval '1 day' where id = $1", [id, soon.toISOString(), end.toISOString(), idle.id]);
    await runMaintenance(db); await runMaintenance(db);
    const [{ n }] = await db.query("select count(*)::int n from emails where appointment_id = $1 and kind = 'reminder'", [id]);
    assert.equal(n, 1);
  });
});
