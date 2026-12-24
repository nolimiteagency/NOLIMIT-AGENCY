import type { Metadata } from "next";
import { Calendar } from "@/components/admin/calendar";
import { adminContext } from "@/lib/admin-page";
import { listServices, listStylists } from "@/lib/salon";
import { today } from "@/lib/time";

export const metadata: Metadata = { title: "Calendrier" };

export default async function Page() {
  const { db, salon } = await adminContext();
  return <Calendar stylists={await listStylists(db, salon.id)} services={await listServices(db, salon.id)} tz={salon.timezone} today={today(salon.timezone)} />;
}
