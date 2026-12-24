import { adminRoute, uuid } from "@/lib/api";

export const DELETE = adminRoute(async ({ params, db, salon }) => {
  await db.query("delete from gallery_photos where id = $1 and salon_id = $2", [uuid.parse(params.id), salon.id]);
});
