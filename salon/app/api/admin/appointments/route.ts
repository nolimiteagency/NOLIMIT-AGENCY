import { after } from "next/server";
import { z } from "zod";
import { adminRoute, email, phone, required, text, uuid } from "@/lib/api";
import { createAdminBooking } from "@/lib/bookings";
import { flushEmails } from "@/lib/emails";

const Body = z.object({
  stylist_id: uuid, service_id: uuid, start: z.iso.datetime(), duration_min: z.number().int().min(5).max(600).optional(),
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]).default("confirmed"),
  comment: text(500).default(""), client_id: uuid.nullish(), notify: z.boolean().default(true),
  client: z.object({
    first_name: required("Prénom", 60), last_name: text(60).default(""),
    phone: z.union([z.literal(""), phone]).default(""), email: z.union([z.literal("").transform(() => null), email]).nullable().default(null),
  }).optional(),
});

export const POST = adminRoute(async ({ req, db }) => {
  const r = await createAdminBooking(db, Body.parse(await req.json()));
  after(() => flushEmails());
  return r;
});
