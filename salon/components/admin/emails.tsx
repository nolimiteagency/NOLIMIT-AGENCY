"use client";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, Sheet, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatDate, formatTime } from "@/lib/format";
import { PageTitle, useAction } from "./common";

type Row = { id: string; label: string; to_email: string; subject: string; status: string; error: string | null; created_at: string };
const STATE: Record<string, [string, string]> = { queued: ["En file", "bg-waitbg text-wait"], sending: ["Envoi", "bg-waitbg text-wait"], sent: ["Envoyé", "bg-okbg text-ok"], simulated: ["Simulé", "bg-line text-coal"], failed: ["Échec", "bg-badbg text-bad"] };

export function Emails({ rows, live, tz, reminder }: { rows: Row[]; live: boolean; tz: string; reminder: number }) {
  const [open, setOpen] = useState<{ row: Row; html: string } | null>(null), toast = useToast(), { run, busy } = useAction();
  return (
    <>
      <PageTitle title="E-mails envoyés" />
      <p className={cx("mb-6 p-5", live ? "bg-white" : "bg-waitbg text-wait")}>{live ? `Confirmations, changements et annulations partent aussitôt. Les rappels partent ${reminder} h avant le rendez-vous.` : "Aucun service d'envoi n'est configuré : les e-mails sont créés et consultables ici, mais ne sont pas expédiés. Le fichier README explique comment brancher Resend ou Gmail."}</p>
      {!rows.length ? <p className="bg-white p-6">Aucun e-mail pour l'instant. Le premier partira à la prochaine réservation.</p> : (
        <ul className="divide-y divide-line bg-white">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 px-5 py-3.5 text-left hover:bg-sandlight" onClick={async () => { try { setOpen({ row: r, ...(await api<{ html: string }>(`/api/admin/emails/${r.id}`)) }); } catch (e) { toast((e as Error).message, true); } }}>
                <span className="min-w-0"><span className="block truncate font-medium">{r.subject}</span><span className="block truncate text-sm text-ash">{r.label}, à {r.to_email}</span>{r.error && <span className="block text-sm text-bad">{r.error}</span>}</span>
                <span className="text-right"><span className={cx("inline-block px-2 py-0.5 text-sm font-medium", STATE[r.status]?.[1])}>{STATE[r.status]?.[0]}</span><span className="mt-1 block text-sm text-ash">{formatDate(r.created_at, tz, { day: "numeric", month: "short" })} {formatTime(r.created_at, tz)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Sheet title={open.row.label} onClose={() => setOpen(null)} footer={<Button variant="outline" className="flex-1" busy={busy} onClick={async () => { if (await run(() => api(`/api/admin/emails/${open.row.id}`, "POST"), "E-mail remis en file d'envoi")) setOpen(null); }}>Envoyer de nouveau</Button>}>
          <p className="mb-4 text-ash">À {open.row.to_email}</p>
          <iframe title="Aperçu de l'e-mail" sandbox="allow-popups" srcDoc={open.html} className="h-[42rem] w-full border border-line" />
        </Sheet>
      )}
    </>
  );
}
