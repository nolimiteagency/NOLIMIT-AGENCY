import { z } from "zod";
import { adminRoute, dayField, hhmm, uuid } from "@/lib/api";
import { outsideHours } from "@/lib/conflicts";
import { AppError } from "@/lib/errors";

const Body = z.object({ stylist_id: uuid, day: dayField, starts: hhmm, ends: hhmm, break_start: hhmm.nullable(), break_end: hhmm.nullable() })
  .refine((d) => d.starts < d.ends, "L'heure de fin doit suivre l'heure de début.")
  .refine((d) => !d.break_start === !d.break_end, "Indiquez le début et la fin de la pause.")
  .refine((d) => !d.break_start || (d.break_start < d.break_end! && d.break_start >= d.starts && d.break_end! <= d.ends), "La pause doit tenir dans la journée de travail.");

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = Body.parse(await req.json());
  const [r] = await db.tx(async (q) => {
    await q.query("select 1 from stylists where id = $1 for update", [b.stylist_id]);
    return q.query(
      `insert into special_hours (stylist_id, salon_id, day, starts, ends, break_start, break_end)
       select id, salon_id, $3::date, $4::time, $5::time, $6::time, $7::time from stylists where id = $1 and salon_id = $2
       on conflict (stylist_id, day) do update set starts = excluded.starts, ends = excluded.ends, break_start = excluded.break_start, break_end = excluded.break_end
       returning id`, [b.stylist_id, salon.id, b.day, b.starts, b.ends, b.break_start, b.break_end]);
  });
  if (!r) throw new AppError(404, "Coiffeur introuvable.");
  return { conflicts: await outsideHours(db, salon, b.stylist_id) };
});
