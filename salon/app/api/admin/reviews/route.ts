import { z } from "zod";
import { adminRoute, required } from "@/lib/api";

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = z.object({ author: required("Auteur", 60), body: required("Avis", 500), rating: z.number().int().min(1).max(5) }).parse(await req.json());
  const [r] = await db.query("insert into reviews (salon_id, author, body, rating) values ($1, $2, $3, $4) returning id", [salon.id, b.author, b.body, b.rating]);
  return r;
});
