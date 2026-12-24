import { adminRoute, uuid } from "@/lib/api";
import { APPOINTMENT_SELECT } from "@/lib/bookings";
import { ClientBody } from "@/lib/client-form";
import { listClients } from "@/lib/clients";
import { AppError } from "@/lib/errors";

export const GET = adminRoute(async ({ params, db, salon }) => {
  const id = uuid.parse(params.id);
  const [client] = await listClients(db, salon.id, { id });
  if (!client) throw new AppError(404, "Client introuvable.");
  return { client, history: await db.query(`${APPOINTMENT_SELECT} where a.client_id = $1 order by a.starts_at desc limit 200`, [id]) };
});

export const PUT = adminRoute(async ({ req, params, db, salon }) => {
  const b = ClientBody.parse(await req.json());
  await db.query("update clients set first_name = $3, last_name = $4, phone = $5, email = $6, notes = $7 where id = $1 and salon_id = $2",
    [uuid.parse(params.id), salon.id, b.first_name, b.last_name, b.phone, b.email, b.notes]);
});

/** Droit à l'effacement (RGPD) : supprime la fiche et ses rendez-vous. */
export const DELETE = adminRoute(async ({ params, db, salon }) => {
  await db.query("delete from clients where id = $1 and salon_id = $2", [uuid.parse(params.id), salon.id]);
});
