import { after } from "next/server";
import { z } from "zod";
import { clientIp, email, phone, publicRoute, required, text, uuid } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { createPublicBooking } from "@/lib/bookings";
import { flushEmails } from "@/lib/emails";

const Body = z.object({
  requestId: uuid, serviceId: uuid, stylistId: uuid.nullable(), start: z.iso.datetime(),
  firstName: required("Prénom", 60), lastName: required("Nom", 60), phone, email, comment: text(500).default(""),
});

export const POST = publicRoute(async ({ req, db }) => {
  const body = Body.parse(await req.json());
  await rateLimit(db, `book:${clientIp(req)}`, 15, 60);
  const booking = await createPublicBooking(db, body);
  after(() => flushEmails());
  return booking;
});
