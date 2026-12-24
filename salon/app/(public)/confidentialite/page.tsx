import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getSalon } from "@/lib/salon";

export const metadata: Metadata = { title: "Confidentialité" };

export default async function Page() {
  const s = await getSalon();
  return (
    <>
      <SiteHeader salon={s} />
      <main className="mx-auto max-w-2xl space-y-6 px-5 py-14 text-lg leading-relaxed md:px-10">
        <h1 className="text-5xl">Confidentialité</h1>
        <p>Quand vous réservez, {s.name} enregistre votre prénom, votre nom, votre téléphone, votre e-mail et votre commentaire éventuel. Ces informations servent à préparer vos rendez-vous, à vous les confirmer et à vous les rappeler.</p>
        <p>Seul le salon y a accès. Elles ne sont ni vendues ni utilisées à des fins publicitaires. Le site n'utilise aucun cookie de suivi.</p>
        <p>Vous pouvez demander à consulter, corriger ou supprimer vos données{s.email && <> en écrivant à <a className="underline" href={`mailto:${s.email}`}>{s.email}</a></>}{s.phone && <> ou en appelant le {s.phone}</>}. Vous pouvez aussi saisir la CNIL.</p>
      </main>
      <SiteFooter salon={s} />
    </>
  );
}
