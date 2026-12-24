import type { Status } from "./format";

export type Salon = {
  id: string; name: string; logo_url: string | null; hero_url: string | null; about_url: string | null; tagline: string; about: string;
  address: string; postal_code: string; city: string; phone: string; email: string; instagram: string;
  timezone: string; buffer_min: number; lead_min: number; max_days: number; slot_step: number;
  cancel_hours: number; cancel_policy: string; reminder_hours: number; auto_confirm: boolean;
};
export type OpeningHour = { weekday: number; is_open: boolean; opens: string; closes: string };
export type Service = {
  id: string; name: string; description: string; price_cents: number; duration_min: number;
  photo_url: string | null; active: boolean; position: number; stylist_ids: string[];
};
export type Stylist = {
  id: string; name: string; role: string; bio: string; photo_url: string | null; active: boolean; position: number;
};
export type Review = { id: string; author: string; body: string; rating: number };
export type Photo = { id: string; url: string; alt: string };
export type Client = {
  id: string; first_name: string; last_name: string; phone: string; email: string | null; notes: string;
};
export type ClientRow = Client & { visits: number; last_visit: string | null; next_visit: string | null; spent_cents: number };
export type Appointment = {
  id: string; stylist_id: string; stylist_name: string; service_id: string | null; service_name: string;
  price_cents: number; starts_at: string; ends_at: string; status: Status; comment: string; source: string;
  booked_name: string; booked_phone: string; created_at: string;
  client_id: string; first_name: string; last_name: string; phone: string; email: string | null; notes: string;
};
export type Block = { id: string; stylist_id: string; starts_at: string; ends_at: string; reason: string };
export type WorkDay = {
  weekday: number; is_open: boolean; starts: string; ends: string; break_start: string | null; break_end: string | null;
};
export type SpecialDay = Omit<WorkDay, "weekday" | "is_open"> & { id: string; day: string };
export type TimeOff = { id: string; first_day: string; last_day: string; reason: string };
export type Slot = { iso: string; time: string; stylistIds: string[] };
export type CalendarData = {
  appointments: Appointment[]; blocks: Block[];
  /** plages travaillées en minutes : hours[stylistId][jour] */
  hours: Record<string, Record<string, [number, number][]>>;
  timeOff: Record<string, Record<string, string>>;
};
