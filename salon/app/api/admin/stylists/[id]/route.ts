import { adminRoute, uuid } from "@/lib/api";
import { StylistBody } from "@/lib/stylist-form";

/** Un coiffeur qui part se désactive : son historique reste consultable. */
export const PUT = adminRoute(async ({ req, params, db, salon }) => {
  const b = StylistBody.parse(await req.json());
  await db.query("update stylists set name = $3, role = $4, bio = $5, photo_url = $6, active = $7 where id = $1 and salon_id = $2",
    [uuid.parse(params.id), salon.id, b.name, b.role, b.bio, b.photo_url, b.active]);
});
