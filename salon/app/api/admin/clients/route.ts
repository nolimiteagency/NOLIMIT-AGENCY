import { adminRoute } from "@/lib/api";
import { listClients } from "@/lib/clients";
import { ClientBody } from "@/lib/client-form";

export const GET = adminRoute(({ req, db, salon }) =>
  listClients(db, salon.id, { search: (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100), limit: 8 }));

export const POST = adminRoute(async ({ req, db, salon }) => {
  const b = ClientBody.parse(await req.json());
  const [c] = await db.query("insert into clients (salon_id, first_name, last_name, phone, email, notes) values ($1, $2, $3, $4, $5, $6) returning id",
    [salon.id, b.first_name, b.last_name, b.phone, b.email, b.notes]);
  return c;
});
