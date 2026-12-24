import { z } from "zod";
import { adminRoute, hhmm, uuid } from "@/lib/api";
import { outsideHours } from "@/lib/conflicts";
import type { Q } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SpecialDay, TimeOff, WorkDay } from "@/lib/types";

const cut = <T extends Record<string, any>>(r: T) => {
  const o: any = { ...r };
  for (const k of ["starts", "ends", "break_start", "break_end"]) o[k] = o[k]?.slice(0, 5) ?? null;
  return o as T;
};

export const GET = adminRoute(async ({ params, db, salon }) => {
  const args = [uuid.parse(params.id), salon.id];
  const cols = "starts::text, ends::text, break_start::text, break_end::text";
  const week = await db.query<WorkDay>(`select weekday, is_open, ${cols} from working_hours where stylist_id = $1 and salon_id = $2 order by weekday`, args);
  return {
    week: Array.from({ length: 7 }, (_, i) => {
      const w = week.find((x) => x.weekday === i + 1);
      return w ? cut(w) : { weekday: i + 1, is_open: false, starts: "09:00", ends: "18:00", break_start: null, break_end: null };
    }),
    special: (await db.query<SpecialDay>(`select id, day, ${cols} from special_hours where stylist_id = $1 and salon_id = $2 and day >= current_date - 1 order by day`, args)).map(cut),
    timeOff: await db.query<TimeOff>("select id, first_day, last_day, reason from time_off where stylist_id = $1 and salon_id = $2 and last_day >= current_date - 1 order by first_day", args),
    blocks: await db.query("select id, stylist_id, starts_at, ends_at, reason from blocks where stylist_id = $1 and salon_id = $2 and ends_at > now() order by starts_at", args),
    conflicts: await outsideHours(db, salon, args[0]),
  };
});

const Week = z.array(z.object({
  weekday: z.number().int().min(1).max(7), is_open: z.boolean(), starts: hhmm, ends: hhmm, break_start: hhmm.nullable(), break_end: hhmm.nullable(),
}).refine((d) => d.starts < d.ends, "L'heure de fin doit suivre l'heure de début.")
  .refine((d) => !d.break_start === !d.break_end, "Indiquez le début et la fin de la pause.")
  .refine((d) => !d.break_start || (d.break_start < d.break_end! && d.break_start >= d.starts && d.break_end! <= d.ends), "La pause doit tenir dans la journée de travail."),
).length(7).refine((w) => new Set(w.map((d) => d.weekday)).size === 7, "Semaine incomplète.");

export const PUT = adminRoute(async ({ req, params, db, salon }) => {
  const id = uuid.parse(params.id), week = Week.parse(await req.json());
  await db.tx(async (q: Q) => {
    if (!(await q.query("select 1 from stylists where id = $1 and salon_id = $2 for update", [id, salon.id])).length) throw new AppError(404, "Coiffeur introuvable.");
    for (const d of week) {
      await q.query(
        `insert into working_hours (stylist_id, salon_id, weekday, is_open, starts, ends, break_start, break_end) values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (stylist_id, weekday) do update set is_open = excluded.is_open, starts = excluded.starts, ends = excluded.ends,
           break_start = excluded.break_start, break_end = excluded.break_end`,
        [id, salon.id, d.weekday, d.is_open, d.starts, d.ends, d.break_start, d.break_end]);
    }
  });
  return { conflicts: await outsideHours(db, salon, id) };
});
