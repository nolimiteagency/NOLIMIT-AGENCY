import { loadPlanning } from "./availability";
import { APPOINTMENT_SELECT } from "./bookings";
import type { Q } from "./db";
import { addDays, toLocal, today } from "./time";
import type { Appointment, Salon } from "./types";

/** Rendez-vous à venir qui tombent désormais hors des horaires du coiffeur (après un changement ou un congé). */
export async function outsideHours(q: Q, salon: Salon, stylistId: string): Promise<Appointment[]> {
  const from = today(salon.timezone), to = addDays(from, 366);
  const appts = await q.query<Appointment>(
    `${APPOINTMENT_SELECT} where a.salon_id = $1 and a.stylist_id = $2 and a.status in ('pending', 'confirmed') and a.starts_at > now() order by a.starts_at`,
    [salon.id, stylistId]);
  if (!appts.length) return [];
  const planning = await loadPlanning(q, salon, from, to);
  return appts.filter((a) => {
    const s = toLocal(a.starts_at, salon.timezone), len = (+new Date(a.ends_at) - +new Date(a.starts_at)) / 60_000;
    return !planning.windows(stylistId, s.day).some(([x, y]) => x <= s.minutes && s.minutes + len <= y);
  });
}
