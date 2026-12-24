import type { Q } from "./db";
import { computeSlots, workWindows, type DaySchedule, type Range } from "./slots";
import { addDays, daysBetween, toHHMM, toLocal, toMinutes, toUtc, weekday, type Day } from "./time";
import type { Salon, Slot } from "./types";

type HoursRow = { stylist_id: string; starts: string; ends: string; break_start: string | null; break_end: string | null };
const schedule = (r: HoursRow): DaySchedule => ({
  starts: toMinutes(r.starts), ends: toMinutes(r.ends),
  breakStart: r.break_start ? toMinutes(r.break_start) : null, breakEnd: r.break_end ? toMinutes(r.break_end) : null,
});

/** Charge tout ce qui détermine les disponibilités sur une période. Priorité : congés > horaires exceptionnels > semaine type. */
export async function loadPlanning(q: Q, salon: Salon, from: Day, to: Day, ignoreAppointment?: string) {
  const start = toUtc(from, 0, salon.timezone).toISOString();
  const end = toUtc(addDays(to, 1), 0, salon.timezone).toISOString();
  const weekly = await q.query<HoursRow & { weekday: number }>(
    "select stylist_id, weekday, starts::text, ends::text, break_start::text, break_end::text from working_hours where salon_id = $1 and is_open", [salon.id]);
  const special = await q.query<HoursRow & { day: string }>(
    "select stylist_id, day, starts::text, ends::text, break_start::text, break_end::text from special_hours where salon_id = $1 and day between $2 and $3", [salon.id, from, to]);
  const off = await q.query<{ stylist_id: string; first_day: string; last_day: string; reason: string }>(
    "select stylist_id, first_day, last_day, reason from time_off where salon_id = $1 and first_day <= $3 and last_day >= $2", [salon.id, from, to]);
  const appts = await q.query<{ id: string; stylist_id: string; s: Date; e: Date }>(
    `select id, stylist_id, starts_at s, busy_until e from appointments
     where salon_id = $1 and status <> 'cancelled' and starts_at < $3 and busy_until > $2`, [salon.id, start, end]);
  const blocks = await q.query<{ stylist_id: string; s: Date; e: Date }>(
    "select stylist_id, starts_at s, ends_at e from blocks where salon_id = $1 and starts_at < $3 and ends_at > $2", [salon.id, start, end]);

  const ranges = (rows: { stylist_id: string; s: Date; e: Date }[], id: string): Range[] =>
    rows.filter((r) => r.stylist_id === id).map((r) => [r.s.getTime(), r.e.getTime()]);

  const timeOff = (id: string, day: Day) => off.find((o) => o.stylist_id === id && o.first_day <= day && day <= o.last_day);
  const windows = (id: string, day: Day): Range[] => {
    if (timeOff(id, day)) return [];
    const row = special.find((s) => s.stylist_id === id && s.day === day)
      ?? weekly.find((w) => w.stylist_id === id && w.weekday === weekday(day));
    return workWindows(row ? schedule(row) : null);
  };
  return {
    timeOff, windows,
    appointments: (id: string) => ranges(appts.filter((a) => a.id !== ignoreAppointment), id),
    blocks: (id: string) => ranges(blocks, id),
  };
}

export async function findSlots(q: Q, salon: Salon, o: {
  duration: number; stylistIds: string[]; from: Day; to: Day; ignoreAppointment?: string; now?: Date;
}): Promise<Record<Day, Slot[]>> {
  const now = o.now ?? new Date();
  const first = toLocal(now, salon.timezone).day;
  const last = addDays(first, salon.max_days);
  const from = o.from < first ? first : o.from;
  const to = o.to > last ? last : o.to;
  const out: Record<Day, Slot[]> = {};
  if (from > to) return out;

  const planning = await loadPlanning(q, salon, from, to, o.ignoreAppointment);
  const busy = o.stylistIds.map((id) => ({ id, appointments: planning.appointments(id), blocks: planning.blocks(id) }));
  const latest = toUtc(addDays(last, 1), 0, salon.timezone).getTime() - 1;
  for (const day of daysBetween(from, to)) {
    const byStart = new Map<number, string[]>();
    for (const b of busy) {
      const starts = computeSlots({
        day, tz: salon.timezone, windows: planning.windows(b.id, day), appointments: b.appointments, blocks: b.blocks,
        duration: o.duration, buffer: salon.buffer_min, step: salon.slot_step,
        earliest: now.getTime() + salon.lead_min * 60_000, latest,
      });
      for (const s of starts) byStart.set(s, [...(byStart.get(s) ?? []), b.id]);
    }
    out[day] = [...byStart].sort((a, b) => a[0] - b[0]).map(([t, stylistIds]) => ({
      iso: new Date(t).toISOString(), time: toHHMM(toLocal(new Date(t), salon.timezone).minutes), stylistIds,
    }));
  }
  return out;
}

/** Part du temps travaillé déjà réservée, en %, hors créneaux bloqués. */
export async function fillRate(q: Q, salon: Salon, stylistIds: string[], from: Day, to: Day) {
  const p = await loadPlanning(q, salon, from, to);
  let open = 0, booked = 0;
  for (const id of stylistIds) {
    const appts = p.appointments(id), blocks = p.blocks(id);
    for (const day of daysBetween(from, to)) {
      for (const [a, b] of p.windows(id, day)) {
        const s = toUtc(day, a, salon.timezone).getTime(), e = toUtc(day, b, salon.timezone).getTime();
        const inside = (r: Range[]) => r.reduce((n, [x, y]) => n + Math.max(0, Math.min(y, e) - Math.max(x, s)), 0);
        open += e - s - inside(blocks);
        booked += inside(appts);
      }
    }
  }
  return open > 0 ? Math.min(100, Math.round((booked / open) * 100)) : 0;
}
