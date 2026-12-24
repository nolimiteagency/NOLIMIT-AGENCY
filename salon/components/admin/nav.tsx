"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Clock, ExternalLink, Images, LayoutDashboard, LogOut, Mail, MoreHorizontal, Scissors, Settings, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { cx } from "@/lib/cx";

const MAIN = [["/admin", "Tableau de bord", LayoutDashboard, "Accueil"], ["/admin/calendrier", "Calendrier", CalendarDays, "Agenda"], ["/admin/disponibilites", "Mes disponibilités", Clock, "Dispos"], ["/admin/clients", "Clients", Users, "Clients"]] as const;
const MORE = [["/admin/prestations", "Prestations", Scissors], ["/admin/equipe", "Équipe", UserRound], ["/admin/vitrine", "Photos et avis", Images], ["/admin/notifications", "E-mails envoyés", Mail], ["/admin/parametres", "Paramètres", Settings]] as const;

export function AdminNav({ salon, email }: { salon: { name: string; logo_url: string | null }; email: string }) {
  const path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const on = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));
  const logout = async () => { await api("/api/admin/logout", "POST").catch(() => {}); location.href = "/admin/connexion"; };
  const item = (h: string, label: string, Icon: typeof Clock) => (
    <Link key={h} href={h} aria-current={on(h) ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 px-3 transition-colors", on(h) ? "bg-sand text-black" : "text-white/80 hover:bg-white/10 hover:text-white")}>
      <Icon size={19} strokeWidth={1.7} />{label}
    </Link>
  );
  const extra = (
    <>
      <a href="/" target="_blank" className="flex min-h-11 items-center gap-3 px-3 text-white/80 hover:bg-white/10 hover:text-white"><ExternalLink size={19} strokeWidth={1.7} />Voir le site</a>
      <button type="button" onClick={logout} className="flex min-h-11 w-full items-center gap-3 px-3 text-white/80 hover:bg-white/10 hover:text-white"><LogOut size={19} strokeWidth={1.7} />Se déconnecter</button>
    </>
  );
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-black px-3 py-6 text-white md:flex">
        <Link href="/admin" className="mb-9 px-3 font-display text-2xl leading-none font-medium tracking-tight">{salon.logo_url ? <img src={salon.logo_url} alt={salon.name} className="h-9 w-auto max-w-full object-contain" /> : salon.name}</Link>
        <nav aria-label="Administration" className="space-y-1">{MAIN.map(([h, l, I]) => item(h, l, I))}<div className="h-5" />{MORE.map(([h, l, I]) => item(h, l, I))}</nav>
        <div className="mt-auto space-y-1 pt-8">{extra}<p className="truncate px-3 pt-2 text-sm text-white/50" title={email}>{email}</p></div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 bg-black pb-[env(safe-area-inset-bottom)] text-white md:hidden">
        {open && <div className="appear border-b border-white/15 p-3">{MORE.map(([h, l, I]) => item(h, l, I))}{extra}</div>}
        <nav aria-label="Administration" className="grid grid-cols-5">
          {MAIN.map(([h, , Icon, short]) => (
            <Link key={h} href={h} aria-current={on(h) ? "page" : undefined} className={cx("flex min-h-16 flex-col items-center justify-center gap-1 text-xs", on(h) ? "text-sand" : "text-white/75")}><Icon size={21} strokeWidth={1.7} />{short}</Link>
          ))}
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cx("flex min-h-16 flex-col items-center justify-center gap-1 text-xs", open || MORE.some(([h]) => on(h)) ? "text-sand" : "text-white/75")}><MoreHorizontal size={21} />Plus</button>
        </nav>
      </div>
    </>
  );
}
