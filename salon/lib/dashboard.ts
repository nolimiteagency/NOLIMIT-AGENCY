import { fillRate } from "./availability";
import { APPOINTMENT_SELECT } from "./bookings";
import type { Q } from "./db";
import { addDays, addMonths, startOfMonth, startOfWeek, today, toUtc } from "./time";
import type { Appointment, Salon, Stylist } from "./types";

export async function loadDashboard(q: Q, salon: Salon, stylists: Stylist[]) {
  const tz = salon.timezone, day = today(tz), week = startOfWeek(day), month = startOfMonth(day);
  const at = (d: string) => toUtc(d, 0, tz).toISOString();
  const count = async (from: string, to: string) => (await q.query<{ n: number; cents: number }>(
    `select count(*)::int n, coalesce(sum(price_cents) filter (where status <> 'no_show'), 0)::int cents
     from appointments where salon_id = $1 and status <> 'cancelled' and starts_at >= $2 and starts_at < $3`, [salon.id, at(from), at(to)]))[0];
  const newClients = async (from: string, to: string) => (await q.query<{ n: number }>(
    "select count(*)::int n from clients where salon_id = $1 and created_at >= $2 and created_at < $3", [salon.id, at(from), at(to)]))[0].n;
  const ids = stylists.filter((s) => s.active).map((s) => s.id);
  const list = (where: string, params: unknown[]) => q.query<Appointment>(`${APPOINTMENT_SELECT} where a.salon_id = $1 and ${where}`, [salon.id, ...params]);

  return {
    day,
    today: await count(day, addDays(day, 1)),
    week: await count(week, addDays(week, 7)),
    month: await count(month, addMonths(month, 1)),
    newClients: await newClients(month, addMonths(month, 1)),
    fill: await fillRate(q, salon, ids, week, addDays(week, 6)),
    fillNext: await fillRate(q, salon, ids, addDays(week, 7), addDays(week, 13)),
    upcoming: await list("a.status in ('pending', 'confirmed') and a.ends_at > now() order by a.starts_at limit 8", []),
    pending: await list("a.status = 'pending' and a.starts_at > now() order by a.starts_at limit 20", []),
  };
}
