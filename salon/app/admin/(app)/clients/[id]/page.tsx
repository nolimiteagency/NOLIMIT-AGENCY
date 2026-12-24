import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientDetail } from "@/components/admin/client-detail";
import { adminContext } from "@/lib/admin-page";
import { APPOINTMENT_SELECT } from "@/lib/bookings";
import { listClients } from "@/lib/clients";
import type { Appointment } from "@/lib/types";

export const metadata: Metadata = { title: "Fiche client" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { db, salon } = await adminContext(), { id } = await params;
  const [client] = await listClients(db, salon.id, { id });
  if (!client) notFound();
  const history = await db.query<Appointment>(`${APPOINTMENT_SELECT} where a.client_id = $1 order by a.starts_at desc limit 200`, [client.id]);
  return <ClientDetail key={client.id} client={client} history={history} tz={salon.timezone} />;
}
