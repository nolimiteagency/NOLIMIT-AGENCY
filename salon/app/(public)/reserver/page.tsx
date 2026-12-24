import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-chrome";
import { getDb } from "@/lib/db";
import { getSalon, listServices, listStylists } from "@/lib/salon";
import { today } from "@/lib/time";
import { BookingFlow } from "./flow";

export const metadata: Metadata = { title: "Prendre rendez-vous" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams, db = await getDb(), salon = await getSalon(db);
  const services = (await listServices(db, salon.id, true)).filter((s) => s.stylist_ids.length);
  const start = q.horaire && !Number.isNaN(Date.parse(q.horaire)) ? new Date(q.horaire).toISOString() : null;
  return (
    <>
      <SiteHeader salon={salon} />
      <BookingFlow services={services} stylists={await listStylists(db, salon.id, true)} today={today(salon.timezone)}
        salon={{ timezone: salon.timezone, max_days: salon.max_days, cancel_policy: salon.cancel_policy, auto_confirm: salon.auto_confirm, phone: salon.phone }}
        initial={{ service: q.prestation ?? null, stylist: q.coiffeur ?? null, start }} />
    </>
  );
}
