import { toUtc, type Day } from "./time";

export type Range = [start: number, end: number];

export type DaySchedule = {
  starts: number; ends: number; breakStart: number | null; breakEnd: number | null;
};

/** Plages travaillées d'une journée, pause déduite, en minutes locales. */
export function workWindows(s: DaySchedule | null): Range[] {
  if (!s) return [];
  if (s.breakStart == null || s.breakEnd == null) return [[s.starts, s.ends]];
  return ([[s.starts, s.breakStart], [s.breakEnd, s.ends]] as Range[]).filter(([a, b]) => a < b);
}

const overlaps = (a: number, b: number, ranges: Range[]) => ranges.some(([s, e]) => a < e && s < b);

/**
 * Créneaux libres d'un coiffeur pour une journée.
 * - la prestation doit tenir entièrement dans une plage travaillée ;
 * - le battement est exigé avant et après les autres rendez-vous, pas avant une pause ni la fermeture ;
 * - `appointments` va du début à la fin battement compris, `blocks` du début à la fin.
 */
export function computeSlots(o: {
  day: Day; tz: string; windows: Range[]; appointments: Range[]; blocks: Range[];
  duration: number; buffer: number; step: number; earliest: number; latest: number;
}): number[] {
  const out: number[] = [];
  for (const [from, to] of o.windows) {
    for (let m = from; m + o.duration <= to; m += o.step) {
      const start = toUtc(o.day, m, o.tz).getTime();
      if (start < o.earliest || start > o.latest) continue;
      const end = start + o.duration * 60_000;
      if (overlaps(start, end + o.buffer * 60_000, o.appointments) || overlaps(start, end, o.blocks)) continue;
      out.push(start);
    }
  }
  return out;
}
