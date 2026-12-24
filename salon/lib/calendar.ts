import { loadPlanning } from "./availability";
import { APPOINTMENT_SELECT } from "./bookings";
import type { Q } from "./db";
import { listStylists } from "./salon";
import { addDays, daysBetween, toUtc, type Day } from "./time";
import type { Appointment, Block, CalendarData, Salon } from "./types";

export async function loadCalendar(q: Q, salon: Salon, from: Day, to: Day): Promise<CalendarData> {
  const start = toUtc(from, 0, salon.timezone).toISOString(), end = toUtc(addDays(to, 1), 0, salon.timezone).toISOString();
  const [appointments, blocks, planning, stylists] = [
    await q.query<Appointment>(`${APPOINTMENT_SELECT} where a.salon_id = $1 and a.starts_at < $3 and a.ends_at > $2 order by a.starts_at`, [salon.id, start, end]),
    await q.query<Block>("select id, stylist_id, starts_at, ends_at, reason from blocks where salon_id = $1 and starts_at < $3 and ends_at > $2 order by starts_at", [salon.id, start, end]),
    await loadPlanning(q, salon, from, to), await listStylists(q, salon.id),
  ];
  const hours: CalendarData["hours"] = {}, timeOff: CalendarData["timeOff"] = {};
  for (const s of stylists) {
    hours[s.id] = {}; timeOff[s.id] = {};
    for (const day of daysBetween(from, to)) {
      hours[s.id][day] = planning.windows(s.id, day);
      const off = planning.timeOff(s.id, day);
      if (off) timeOff[s.id][day] = off.reason || "Congés";
    }
  }
  return { appointments, blocks, hours, timeOff };
}
