import { adminRoute } from "@/lib/api";
import { AppError } from "@/lib/errors";

/** Réencode chaque image en WebP : élimine métadonnées, fichiers piégés et SVG actifs. */
export const POST = adminRoute(async ({ req, db, salon }) => {
  const input = Buffer.from(await req.arrayBuffer());
  if (!input.length) throw new AppError(400, "Fichier vide.");
  if (input.length > 4_000_000) throw new AppError(413, "Image trop lourde : 4 Mo maximum.");
  const { default: sharp } = await import("sharp");
  let bytes: Buffer;
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp", "avif", "heif"].includes(format ?? "")) throw new Error("format");
    bytes = await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new AppError(415, "Image illisible. Utilisez un fichier JPG, PNG ou WebP.");
  }
  const [m] = await db.query<{ id: string }>("insert into media (salon_id, mime, bytes) values ($1, 'image/webp', $2) returning id", [salon.id, bytes]);
  return { url: `/api/media/${m.id}` };
});
