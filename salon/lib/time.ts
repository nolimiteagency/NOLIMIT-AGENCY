// Dates du salon : un « jour » est une chaîne AAAA-MM-JJ et une heure un nombre de minutes depuis minuit,
// toujours dans le fuseau du salon. La conversion en UTC tient compte du changement d'heure.

export type Day = string;

const formatters = new Map<string, Intl.DateTimeFormat>();
function parts(date: Date, tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    formatters.set(tz, f);
  }
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(date)) p[x.type] = x.value;
  return p;
}

function offset(ms: number, tz: string) {
  const p = parts(new Date(ms), tz);
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}

export function toUtc(day: Day, minutes: number, tz: string): Date {
  const wall = Date.parse(`${day}T00:00:00Z`) + minutes * 60_000;
  const guess = wall - offset(wall, tz);
  return new Date(wall - offset(guess, tz));
}

export function toLocal(date: Date | string, tz: string): { day: Day; minutes: number } {
  const p = parts(new Date(date), tz);
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: +p.hour * 60 + +p.minute };
}

export const today = (tz: string, now = new Date()) => toLocal(now, tz).day;

export function addDays(day: Day, n: number): Day {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}
/** 1 = lundi … 7 = dimanche */
export const weekday = (day: Day) => new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
export const startOfWeek = (day: Day) => addDays(day, 1 - weekday(day));
export const startOfMonth = (day: Day) => `${day.slice(0, 7)}-01`;
export function addMonths(day: Day, n: number): Day {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}
export function daysBetween(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export const toMinutes = (hhmm: string) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);
export const toHHMM = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export const isDay = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
  new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
