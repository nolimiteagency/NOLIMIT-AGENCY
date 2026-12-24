import { z } from "zod";
import { adminRoute, text, uuid } from "@/lib/api";
import { AppError } from "@/lib/errors";

const Body = z.object({ stylist_id: uuid, start: z.iso.datetime(), end: z.iso.datetime(), reason: text(120).default("") })
  .refine((b) => b.start < b.end, "L'heure de fin doit suivre l'heure de début.");

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = Body.parse(await req.json());
  const [r] = await db.query(
    `insert into blocks (stylist_id, salon_id, starts_at, ends_at, reason)
     select id, salon_id, $3::timestamptz, $4::timestamptz, $5 from stylists where id = $1 and salon_id = $2 returning id`,
    [b.stylist_id, salon.id, b.start, b.end, b.reason]);
  if (!r) throw new AppError(404, "Coiffeur introuvable.");
  return r;
});
