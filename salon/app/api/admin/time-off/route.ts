import { z } from "zod";
import { adminRoute, dayField, text, uuid } from "@/lib/api";
import { outsideHours } from "@/lib/conflicts";
import { AppError } from "@/lib/errors";

const Body = z.object({ stylist_id: uuid, first_day: dayField, last_day: dayField, reason: text(120).default("") })
  .refine((b) => b.first_day <= b.last_day, "Le dernier jour doit suivre le premier.");

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = Body.parse(await req.json());
  const [r] = await db.tx(async (q) => {
    await q.query("select 1 from stylists where id = $1 for update", [b.stylist_id]);
    return q.query("insert into time_off (stylist_id, salon_id, first_day, last_day, reason) select id, salon_id, $3::date, $4::date, $5 from stylists where id = $1 and salon_id = $2 returning id",
      [b.stylist_id, salon.id, b.first_day, b.last_day, b.reason]);
  });
  if (!r) throw new AppError(404, "Coiffeur introuvable.");
  return { conflicts: await outsideHours(db, salon, b.stylist_id) };
});
