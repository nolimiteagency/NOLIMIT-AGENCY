import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ButtonLink } from "@/components/ui";
import { clientCanChange, getByToken } from "@/lib/bookings";
import { getDb } from "@/lib/db";
import { duration, euros, formatDate, formatTime } from "@/lib/format";
import { getSalon } from "@/lib/salon";
import { today } from "@/lib/time";
import { ManageBooking } from "./manage";

export const metadata: Metadata = { title: "Votre rendez-vous", robots: { index: false } };

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await params, fresh = (await searchParams).nouveau === "1";
  const db = await getDb(), salon = await getSalon(db), a = await getByToken(db, token);
  if (!a) notFound();
  const past = +new Date(a.starts_at) < Date.now(), active = !past && (a.status === "confirmed" || a.status === "pending");
  const title = a.status === "cancelled" ? "Ce rendez-vous est annulé" : a.status === "pending" && !past ? "Votre demande est envoyée"
    : past ? "Ce rendez-vous est passé" : fresh ? "C'est réservé" : "Votre rendez-vous";
  const intro = a.status === "pending" && active ? `Le créneau est gardé pour vous. Le salon le confirme par e-mail${a.email ? ` à ${a.email}` : ""}.`
    : fresh && active ? `La confirmation part à l'adresse ${a.email}. Vous recevrez aussi un rappel ${salon.reminder_hours} h avant.` : "";
  const minutes = Math.round((+new Date(a.ends_at) - +new Date(a.starts_at)) / 60000);
  return (
    <>
      <SiteHeader salon={salon} />
      <main className="mx-auto min-h-[70dvh] max-w-3xl px-5 py-12 md:px-10 lg:py-20">
        <h1 className="text-[clamp(2.4rem,6vw,4.2rem)] leading-none">{title}</h1>
        {intro && <p className="mt-5 text-lg text-ash">{intro}</p>}
        <div className={active ? "mt-10 bg-sand p-6 sm:p-9" : "mt-10 bg-mist p-6 sm:p-9"}>
          <p className="font-display text-[clamp(1.7rem,4vw,2.6rem)] leading-tight">{formatDate(a.starts_at, salon.timezone)}<br />à {formatTime(a.starts_at, salon.timezone)}</p>
          <dl className="mt-7 grid gap-5 border-t border-black/25 pt-6 sm:grid-cols-2">
            <div><dt className="text-sm">Prestation</dt><dd className="text-lg font-medium">{a.service_name}, {duration(minutes)}</dd></div>
            <div><dt className="text-sm">Avec</dt><dd className="text-lg font-medium">{a.stylist_name}</dd></div>
            <div><dt className="text-sm">Adresse</dt><dd className="text-lg font-medium">{salon.address}, {salon.postal_code} {salon.city}</dd></div>
            <div><dt className="text-sm">À régler au salon</dt><dd className="text-lg font-medium">{euros(a.price_cents)}</dd></div>
          </dl>
        </div>
        {active
          ? <ManageBooking token={token} canChange={clientCanChange(salon, a)} today={today(salon.timezone)} maxDays={salon.max_days} timezone={salon.timezone} phone={salon.phone} policy={salon.cancel_policy} />
          : <ButtonLink href="/reserver" className="mt-8">Prendre un nouveau rendez-vous</ButtonLink>}
      </main>
      <SiteFooter salon={salon} />
    </>
  );
}
