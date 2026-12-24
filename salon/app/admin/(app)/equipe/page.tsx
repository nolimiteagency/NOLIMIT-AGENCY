import type { Metadata } from "next";
import { Team } from "@/components/admin/team";
import { adminContext } from "@/lib/admin-page";
import { listStylists } from "@/lib/salon";

export const metadata: Metadata = { title: "Équipe" };

export default async function Page() {
  const { db, salon } = await adminContext();
  return <Team stylists={await listStylists(db, salon.id)} />;
}
