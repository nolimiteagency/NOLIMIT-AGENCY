import type { Metadata } from "next";
import { Clients } from "@/components/admin/clients";
import { adminContext } from "@/lib/admin-page";
import { listClients } from "@/lib/clients";

export const metadata: Metadata = { title: "Clients" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { db, salon } = await adminContext(), search = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int n from clients where salon_id = $1", [salon.id]);
  return <Clients clients={await listClients(db, salon.id, { search })} total={n} search={search} tz={salon.timezone} />;
}
