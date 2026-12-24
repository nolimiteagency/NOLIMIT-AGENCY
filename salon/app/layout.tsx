import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Jost } from "next/font/google";
import { appUrl } from "@/lib/emails";
import { getSalon } from "@/lib/salon";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#000000" };

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSalon();
  const title = `${s.name}, salon de coiffure${s.city ? ` à ${s.city}` : ""}`;
  return {
    metadataBase: new URL(appUrl()),
    title: { default: title, template: `%s | ${s.name}` },
    description: `${s.tagline} Réservez votre rendez-vous en ligne en moins d'une minute.`,
    openGraph: { title, description: s.tagline, locale: "fr_FR", type: "website", images: s.hero_url ? [s.hero_url] : undefined },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${jost.variable} ${instrument.variable}`}>
      <body>{children}</body>
    </html>
  );
}
