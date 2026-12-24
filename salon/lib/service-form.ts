import { z } from "zod";
import { imageUrl, required, text, uuid } from "./api";
import type { Q } from "./db";

export const ServiceBody = z.object({
  name: required("Nom", 80), description: text(400).default(""),
  price_cents: z.number({ error: "Prix invalide." }).int().min(0, "Prix invalide.").max(1_000_000, "Prix invalide."),
  duration_min: z.number({ error: "Durée invalide." }).int().min(5, "5 minutes minimum.").max(600, "10 heures maximum."),
  photo_url: imageUrl.default(null), active: z.boolean().default(true), stylist_ids: z.array(uuid).max(100),
});

export async function linkStylists(q: Q, salonId: string, serviceId: string, stylistIds: string[]) {
  await q.query("delete from stylist_services where service_id = $1 and salon_id = $2", [serviceId, salonId]);
  await q.query(
    `insert into stylist_services (stylist_id, service_id, salon_id)
     select id, $1::uuid, salon_id from stylists where salon_id = $2 and id::text = any(string_to_array($3, ','))`, [serviceId, salonId, stylistIds.join(",")]);
}
