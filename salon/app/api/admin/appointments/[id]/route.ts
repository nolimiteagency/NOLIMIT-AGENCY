import { after } from "next/server";
import { z } from "zod";
import { adminRoute, text, uuid } from "@/lib/api";
import { updateAdminBooking } from "@/lib/bookings";
import { flushEmails } from "@/lib/emails";

const Body = z.object({
  start: z.iso.datetime(), duration_min: z.number().int().min(5).max(600), stylist_id: uuid, service_id: uuid,
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]), comment: text(500), notify: z.boolean(),
}).partial();

export const PATCH = adminRoute(async ({ req, params, db }) => {
  await updateAdminBooking(db, uuid.parse(params.id), Body.parse(await req.json()));
  after(() => flushEmails());
});
