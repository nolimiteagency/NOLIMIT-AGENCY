import { adminRoute } from "@/lib/api";
import { linkStylists, ServiceBody } from "@/lib/service-form";

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = ServiceBody.parse(await req.json());
  return db.tx(async (q) => {
    const [s] = await q.query<{ id: string }>(
      `insert into services (salon_id, name, description, price_cents, duration_min, photo_url, active, position)
       values ($1, $2, $3, $4, $5, $6, $7, (select coalesce(max(position), 0) + 1 from services where salon_id = $1)) returning id`,
      [salon.id, b.name, b.description, b.price_cents, b.duration_min, b.photo_url, b.active]);
    await linkStylists(q, salon.id, s.id, b.stylist_ids);
    return s;
  });
});
