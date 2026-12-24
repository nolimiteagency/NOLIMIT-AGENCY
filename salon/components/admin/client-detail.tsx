"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, ConfirmButton, StatusBadge } from "@/components/ui";
import { euros, formatDate, formatTime } from "@/lib/format";
import type { Appointment, ClientRow } from "@/lib/types";
import { ClientFields } from "./client-fields";
import { useAction } from "./common";

export function ClientDetail({ client: c, history, tz }: { client: ClientRow; history: Appointment[]; tz: string }) {
  const router = useRouter(), { run, busy, fields } = useAction();
  const [f, setF] = useState({ first_name: c.first_name, last_name: c.last_name, phone: c.phone, email: c.email ?? "", notes: c.notes });
  const short = (d: string | null) => d ? formatDate(d, tz, { day: "numeric", month: "short", year: "numeric" }) : "–";
  return (
    <>
      <Link href="/admin/clients" className="inline-flex min-h-11 items-center underline underline-offset-4">Tous les clients</Link>
      <h1 className="mt-1 text-[clamp(1.9rem,3.5vw,2.6rem)] leading-tight">{c.first_name} {c.last_name}</h1>
      <dl className="mt-5 grid grid-cols-2 gap-px bg-line outline outline-line lg:grid-cols-4">
        {[["Visites", c.visits], ["Dernière visite", short(c.last_visit)], ["Prochain rendez-vous", short(c.next_visit)], ["Total dépensé", euros(c.spent_cents)]].map(([k, v]) => <div key={k} className="bg-white p-4"><dt className="text-sm text-ash">{k}</dt><dd className="mt-1 font-display text-2xl">{v}</dd></div>)}
      </dl>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <section className="bg-white p-5">
          <h2 className="mb-4 text-2xl">Coordonnées et notes</h2>
          <ClientFields value={f} onChange={setF} errors={fields} />
          <div className="mt-5 flex flex-wrap gap-3">
            <Button busy={busy} onClick={() => run(() => api(`/api/admin/clients/${c.id}`, "PUT", f), "Fiche enregistrée")}>Enregistrer</Button>
            <ConfirmButton busy={busy} confirm="Effacer la fiche et l'historique" onConfirm={async () => { if (await run(() => api(`/api/admin/clients/${c.id}`, "DELETE"), "Client supprimé")) router.replace("/admin/clients"); }}>Supprimer</ConfirmButton>
          </div>
        </section>
        <section className="bg-white">
          <h2 className="px-5 pt-5 pb-3 text-2xl">Historique</h2>
          {!history.length && <p className="px-5 pb-6 text-ash">Aucun rendez-vous pour l'instant.</p>}
          <ul className="divide-y divide-line">
            {history.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0"><p className="font-medium">{a.service_name}</p><p className="text-sm text-ash">{short(a.starts_at)} à {formatTime(a.starts_at, tz)} avec {a.stylist_name}</p>{a.comment && <p className="mt-1 text-sm">{a.comment}</p>}</div>
                <div className="text-right"><StatusBadge status={a.status} /><p className="mt-1 text-sm">{euros(a.price_cents)}</p></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
