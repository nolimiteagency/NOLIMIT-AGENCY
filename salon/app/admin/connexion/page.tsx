import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import { isDemo } from "@/lib/db";
import { getSalon } from "@/lib/salon";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/seed";
import { Logo } from "@/components/site-chrome";
import { Photo } from "@/components/ui";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function Page() {
  if (await currentAdmin()) redirect("/admin");
  const salon = await getSalon();
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_1.2fr]">
      <div className="flex flex-col justify-between gap-12 px-6 py-8 sm:px-14 sm:py-12">
        <Logo salon={salon} />
        <div className="w-full max-w-sm">
          <h1 className="text-5xl">Espace salon</h1>
          <LoginForm demo={isDemo() ? { email: DEMO_EMAIL, password: DEMO_PASSWORD } : null} />
        </div>
        <p className="text-sm text-ash">Accès réservé à l'équipe du salon.</p>
      </div>
      <Photo src="/photos/salon.svg" alt="" className="hidden lg:block" sizes="55vw" />
    </main>
  );
}
