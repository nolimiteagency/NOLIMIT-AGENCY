import { createHash, timingSafeEqual } from "node:crypto";
import { publicRoute } from "@/lib/api";
import { runMaintenance } from "@/lib/bookings";
import { flushEmails } from "@/lib/emails";
import { AppError } from "@/lib/errors";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Rappels et envoi des e-mails en attente. Appelée par le planificateur de l'hébergeur (voir vercel.json). */
export const GET = publicRoute(async ({ req, db }) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(sha(req.headers.get("authorization") ?? ""), sha(`Bearer ${secret}`))) throw new AppError(401, "Non autorisé.");
  return { ...(await runMaintenance(db)), emails: await flushEmails(100) };
});
