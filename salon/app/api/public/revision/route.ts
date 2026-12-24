import { publicRoute } from "@/lib/api";

/** Numéro de version du planning. Les écrans ouverts l'interrogent et ne rechargent que s'il a changé. */
export const GET = publicRoute(async ({ db, salon }) => {
  const [r] = await db.query<{ revision: string }>("select revision::text from salons where id = $1", [salon.id]);
  return r;
});
