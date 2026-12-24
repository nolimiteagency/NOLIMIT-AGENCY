import Link from "next/link";
import { Menu } from "lucide-react";
import type { Salon } from "@/lib/types";
import { ButtonLink, Cut } from "./ui";
import { cx } from "@/lib/cx";

export function Logo({ salon, className, cut }: { salon: Pick<Salon, "name" | "logo_url">; className?: string; cut?: boolean }) {
  return (
    <Link href="/" aria-label={`${salon.name}, accueil`} className={cx("font-display text-2xl leading-none font-medium tracking-tight", className)}>
      {salon.logo_url ? <img src={salon.logo_url} alt={salon.name} className="h-10 w-auto" /> : cut ? <Cut>{salon.name}</Cut> : salon.name}
    </Link>
  );
}

const NAV = [["#prestations", "Prestations"], ["#equipe", "Équipe"], ["#galerie", "Galerie"], ["#avis", "Avis"], ["#infos", "Horaires et accès"]];

export function SiteHeader({ salon, overlay }: { salon: Salon; overlay?: boolean }) {
  return (
    <header className={cx("z-20 w-full", overlay ? "absolute top-0 text-white" : "border-b border-line")}>
      <div className="mx-auto flex h-20 max-w-[88rem] items-center justify-between gap-6 px-5 md:px-10">
        <Logo salon={salon} />
        <nav aria-label="Navigation principale" className="hidden gap-7 lg:flex">
          {NAV.map(([h, l]) => <Link key={h} href={`/${h}`} className="underline-offset-8 hover:underline">{l}</Link>)}
        </nav>
        {overlay && <span className="hidden lg:block"><ButtonLink href="/reserver" variant="sand" small>Prendre rendez-vous</ButtonLink></span>}
        <details className="group relative lg:hidden">
          <summary className="grid size-11 cursor-pointer list-none place-items-center [&::-webkit-details-marker]:hidden" aria-label="Menu"><Menu /></summary>
          <nav aria-label="Menu" className="appear absolute top-12 right-0 w-60 bg-white py-2 text-black shadow-[0_12px_40px_rgb(0_0_0/0.25)]">
            {NAV.map(([h, l]) => <Link key={h} href={`/${h}`} className="block px-5 py-3 text-lg hover:bg-mist">{l}</Link>)}
          </nav>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter({ salon }: { salon: Salon }) {
  return (
    <footer className="bg-black px-5 pt-14 pb-28 text-white md:px-10 lg:pb-14">
      <div className="mx-auto flex max-w-[78rem] flex-wrap items-end justify-between gap-8">
        <div>
          <Logo salon={salon} cut className="text-[clamp(3rem,8vw,6rem)]" />
          <p className="mt-5 text-white/70">{salon.address}, {salon.postal_code} {salon.city}</p>
        </div>
        <div className="flex flex-wrap gap-x-7 gap-y-2 text-white/70">
          {salon.instagram && <a className="hover:text-white" href={`https://www.instagram.com/${encodeURIComponent(salon.instagram.replace(/^@/, ""))}`} rel="noreferrer" target="_blank">Instagram</a>}
          <Link className="hover:text-white" href="/confidentialite">Confidentialité</Link>
          <Link className="hover:text-white" href="/admin">Espace salon</Link>
        </div>
      </div>
    </footer>
  );
}
