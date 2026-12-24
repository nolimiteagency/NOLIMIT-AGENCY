import { z } from "zod";
import { adminRoute, email, hhmm, imageUrl, required, text } from "@/lib/api";

const int = (min: number, max: number) => z.number({ error: "Nombre invalide." }).int().min(min, `Minimum ${min}.`).max(max, `Maximum ${max}.`);
const Body = z.object({
  name: required("Nom du salon", 60), logo_url: imageUrl, hero_url: imageUrl, about_url: imageUrl, tagline: text(160), about: text(1200),
  address: text(160), postal_code: text(12), city: text(80), phone: text(30), email: z.union([z.literal(""), email]), instagram: text(60),
  buffer_min: int(0, 120), lead_min: int(0, 20160), max_days: int(1, 365), slot_step: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)]),
  cancel_hours: int(0, 336), cancel_policy: text(600), reminder_hours: int(1, 168), auto_confirm: z.boolean(),
  hours: z.array(z.object({ weekday: z.number().int().min(1).max(7), is_open: z.boolean(), opens: hhmm, closes: hhmm })
    .refine((h) => h.opens < h.closes, "L'heure de fermeture doit suivre l'heure d'ouverture.")).length(7),
});

export const PUT = adminRoute(async ({ req, db, salon }) => {
  const { hours, ...s } = Body.parse(await req.json());
  await db.tx(async (q) => {
    const keys = Object.keys(s) as (keyof typeof s)[]; // clés fixées par le schéma ci-dessus
    await q.query(`update salons set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, revision = revision + 1 where id = $1`, [salon.id, ...keys.map((k) => s[k])]);
    for (const h of hours) {
      await q.query(
        `insert into opening_hours (salon_id, weekday, is_open, opens, closes) values ($1, $2, $3, $4, $5)
         on conflict (salon_id, weekday) do update set is_open = excluded.is_open, opens = excluded.opens, closes = excluded.closes`,
        [salon.id, h.weekday, h.is_open, h.opens, h.closes]);
    }
  });
});
