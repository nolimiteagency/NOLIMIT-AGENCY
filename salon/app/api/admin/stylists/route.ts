import { adminRoute } from "@/lib/api";
import { StylistBody } from "@/lib/stylist-form";

/** Le nouveau coiffeur propose toutes les prestations ; ses horaires restent fermés tant qu'ils ne sont pas définis. */
export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = StylistBody.parse(await req.json());
  return db.tx(async (q) => {
    const [s] = await q.query<{ id: string }>(
      `insert into stylists (salon_id, name, role, bio, photo_url, active, position)
       values ($1, $2, $3, $4, $5, $6, (select coalesce(max(position), 0) + 1 from stylists where salon_id = $1)) returning id`,
      [salon.id, b.name, b.role, b.bio, b.photo_url, b.active]);
    await q.query("insert into stylist_services (stylist_id, service_id, salon_id) select $1::uuid, id, salon_id from services where salon_id = $2", [s.id, salon.id]);
    return s;
  });
});
