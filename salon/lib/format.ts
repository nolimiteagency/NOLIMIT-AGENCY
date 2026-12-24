import type { Day } from "./time";

export const euros = (cents: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(cents / 100);

export function duration(min: number) {
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const formatDay = (day: Day, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  capital(new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)));

export const formatTime = (date: Date | string, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(date));

export const formatDate = (date: Date | string, tz: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  capital(new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: tz }).format(new Date(date)));

export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export const STATUS = {
  pending: "En attente",
  confirmed: "Confirmé",
  completed: "Terminé",
  cancelled: "Annulé",
  no_show: "Absent",
} as const;
export type Status = keyof typeof STATUS;

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n > 1 ? many : one}`;
