"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { SlotPicker } from "@/components/slot-picker";
import { Button, ConfirmButton } from "@/components/ui";
import { formatDate, formatTime } from "@/lib/format";

export function ManageBooking({ token, canChange, today, maxDays, timezone, phone, policy }: {
  token: string; canChange: boolean; today: string; maxDays: number; timezone: string; phone: string; policy: string;
}) {
  const router = useRouter();
  const [moving, setMoving] = useState(false), [start, setStart] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMessage(null);
    try { await fn(); setMoving(false); setStart(null); setMessage({ text: ok }); router.replace(`/rdv/${token}`); router.refresh(); }
    catch (e) { setStart(null); setMessage({ text: (e as Error).message, bad: true }); }
    setBusy(false);
  };

  return (
    <section className="mt-8">
      {message && <p role="status" className={`appear mb-5 p-4 ${message.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>{message.text}</p>}
      <div className="flex flex-wrap gap-3">
        <a href={`/rdv/${token}/agenda`} className="inline-flex min-h-12 items-center border border-black px-6 font-medium transition-colors hover:bg-black hover:text-white">Ajouter à mon agenda</a>
        {canChange && !moving && <Button variant="quiet" onClick={() => setMoving(true)}>Changer l'horaire</Button>}
        {canChange && <ConfirmButton busy={busy} confirm="Oui, annuler ce rendez-vous" onConfirm={() => run(() => api(`/api/public/bookings/${token}`, "DELETE"), "Votre rendez-vous est annulé.")}>Annuler</ConfirmButton>}
      </div>
      <p className="mt-5 text-ash">{canChange ? policy : <>Ce rendez-vous est trop proche pour être modifié en ligne. Appelez le salon au <a className="text-black underline" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a>.</>}</p>
      {moving && (
        <div className="appear mt-10 border-t border-black pt-8">
          <h2 className="mb-6 text-3xl">Choisissez un nouvel horaire</h2>
          <SlotPicker query={`token=${token}`} today={today} maxDays={maxDays} selected={start} onSelect={(s) => setStart(s.iso)} onLost={() => setStart(null)} />
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button disabled={!start} busy={busy} onClick={() => run(() => api(`/api/public/bookings/${token}`, "PATCH", { start }), "Votre rendez-vous est déplacé.")}>
              {start ? `Déplacer au ${formatDate(start, timezone, { weekday: "long", day: "numeric", month: "long" }).toLowerCase()} à ${formatTime(start, timezone)}` : "Déplacer le rendez-vous"}
            </Button>
            <Button variant="quiet" onClick={() => { setMoving(false); setStart(null); }}>Garder l'horaire actuel</Button>
          </div>
        </div>
      )}
    </section>
  );
}
