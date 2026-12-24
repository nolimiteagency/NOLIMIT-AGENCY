import type { Metadata } from "next";
import { Services } from "@/components/admin/services";
import { adminContext } from "@/lib/admin-page";
import { listServices, listStylists } from "@/lib/salon";

export const metadata: Metadata = { title: "Prestations" };

export default async function Page() {
  const { db, salon } = await adminContext();
  return <Services services={await listServices(db, salon.id)} stylists={await listStylists(db, salon.id, true)} />;
}
