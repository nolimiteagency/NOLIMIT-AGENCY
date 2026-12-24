import type { Metadata } from "next";
import { Availability } from "@/components/admin/availability";
import { adminContext } from "@/lib/admin-page";
import { listStylists } from "@/lib/salon";
import { today } from "@/lib/time";

export const metadata: Metadata = { title: "Mes disponibilités" };

export default async function Page() {
  const { db, salon } = await adminContext();
  return <Availability stylists={await listStylists(db, salon.id, true)} tz={salon.timezone} today={today(salon.timezone)} />;
}
