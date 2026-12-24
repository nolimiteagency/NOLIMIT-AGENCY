import type { Metadata } from "next";
import { Dashboard } from "@/components/admin/dashboard";
import { adminContext } from "@/lib/admin-page";
import { runMaintenance } from "@/lib/bookings";
import { loadCalendar } from "@/lib/calendar";
import { loadDashboard } from "@/lib/dashboard";
import { listServices, listStylists } from "@/lib/salon";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function Page() {
  const { db, salon, admin } = await adminContext();
  await runMaintenance(db); // met à jour les rendez-vous terminés avant de compter
  const stylists = await listStylists(db, salon.id);
  const data = await loadDashboard(db, salon, stylists);
  return <Dashboard data={data} calendar={await loadCalendar(db, salon, data.day, data.day)} stylists={stylists} services={await listServices(db, salon.id)} tz={salon.timezone} name={admin.name} />;
}
