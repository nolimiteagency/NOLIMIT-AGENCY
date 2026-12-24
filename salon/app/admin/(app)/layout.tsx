import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/nav";
import { Toaster } from "@/components/ui";
import { currentAdmin } from "@/lib/auth";
import { getSalon } from "@/lib/salon";

export const metadata: Metadata = { robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin(), salon = await getSalon();
  if (!admin || admin.salon_id !== salon.id) redirect("/admin/connexion");
  return (
    <Toaster>
      <div className="min-h-dvh bg-mist md:grid md:grid-cols-[13.5rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
        <AdminNav salon={{ name: salon.name, logo_url: salon.logo_url }} email={admin.email} />
        <main className="min-w-0 px-4 pt-6 pb-28 sm:px-6 md:px-8 md:py-8 xl:px-10">{children}</main>
      </div>
    </Toaster>
  );
}
