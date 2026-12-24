import { after } from "next/server";
import { adminRoute, uuid } from "@/lib/api";
import { flushEmails } from "@/lib/emails";
import { AppError } from "@/lib/errors";

export const GET = adminRoute(async ({ params, db, salon }) => {
  const [m] = await db.query("select html, error from emails where id = $1 and salon_id = $2", [uuid.parse(params.id), salon.id]);
  if (!m) throw new AppError(404, "E-mail introuvable.");
  return m;
});

/** Renvoyer */
export const POST = adminRoute(async ({ params, db, salon }) => {
  await db.query("update emails set status = 'queued', attempts = 0, error = null where id = $1 and salon_id = $2 and status <> 'sending'", [uuid.parse(params.id), salon.id]);
  after(() => flushEmails());
});
