import { publicRoute, uuid } from "@/lib/api";
import { AppError } from "@/lib/errors";

export const GET = publicRoute(async ({ params, db, salon }) => {
  const [m] = await db.query<{ mime: string; bytes: Uint8Array }>("select mime, bytes from media where id = $1 and salon_id = $2", [uuid.parse(params.id), salon.id]);
  if (!m) throw new AppError(404, "Image introuvable.");
  return new Response(new Uint8Array(m.bytes), { headers: { "Content-Type": m.mime, "Cache-Control": "public, max-age=31536000, immutable" } });
});
