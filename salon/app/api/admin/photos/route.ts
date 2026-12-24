import { z } from "zod";
import { adminRoute, imageUrl, text } from "@/lib/api";

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = z.object({ url: imageUrl.unwrap(), alt: text(160).default("") }).parse(await req.json());
  const [r] = await db.query(
    "insert into gallery_photos (salon_id, url, alt, position) values ($1, $2, $3, (select coalesce(max(position), 0) + 1 from gallery_photos where salon_id = $1)) returning id",
    [salon.id, b.url, b.alt]);
  return r;
});
