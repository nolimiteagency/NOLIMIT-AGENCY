import { z } from "zod";
import { adminRoute, uuid } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { linkStylists, ServiceBody } from "@/lib/service-form";

export const PUT = adminRoute(async ({ req, params, db, salon }) => {
  const id = uuid.parse(params.id), b = ServiceBody.parse(await req.json());
  await db.tx(async (q) => {
    const r = await q.query(
      `update services set name = $3, description = $4, price_cents = $5, duration_min = $6, photo_url = $7, active = $8
       where id = $1 and salon_id = $2 returning id`, [id, salon.id, b.name, b.description, b.price_cents, b.duration_min, b.photo_url, b.active]);
    if (!r.length) throw new AppError(404, "Prestation introuvable.");
    await linkStylists(q, salon.id, id, b.stylist_ids);
  });
});

export const PATCH = adminRoute(async ({ req, params, db, salon }) => {
  const { active } = z.object({ active: z.boolean() }).parse(await req.json());
  await db.query("update services set active = $3 where id = $1 and salon_id = $2", [uuid.parse(params.id), salon.id, active]);
});

/** Les rendez-vous passés gardent le nom et le prix : supprimer une prestation n'efface pas l'historique. */
export const DELETE = adminRoute(async ({ params, db, salon }) => {
  await db.query("delete from services where id = $1 and salon_id = $2", [uuid.parse(params.id), salon.id]);
});
