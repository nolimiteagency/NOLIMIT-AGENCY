import { after } from "next/server";
import { z } from "zod";
import { publicRoute } from "@/lib/api";
import { cancelByClient, rescheduleByClient } from "@/lib/bookings";
import { flushEmails } from "@/lib/emails";

export const PATCH = publicRoute(async ({ req, params, db }) => {
  const { start } = z.object({ start: z.iso.datetime() }).parse(await req.json());
  await rescheduleByClient(db, params.token, start);
  after(() => flushEmails());
});

export const DELETE = publicRoute(async ({ params, db }) => {
  await cancelByClient(db, params.token);
  after(() => flushEmails());
});
