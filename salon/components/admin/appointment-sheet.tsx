"use client";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { Button, Checkbox, ConfirmButton, Input, Select, Sheet, StatusBadge, STATUS_STYLE, Textarea } from "@/components/ui";
import { cx } from "@/lib/cx";
import { duration, euros, formatDate, formatTime, STATUS, type Status } from "@/lib/format";
import { toHHMM, toLocal, toMinutes, today, toUtc } from "@/lib/time";
import type { Appointment, ClientRow, Service, Stylist } from "@/lib/types";
import { useAction } from "./common";

const iso = (day: string, time: string, tz: string) => toUtc(day, toMinutes(time), tz).toISOString();
const DURATIONS = [15, 20, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300];
const DurationSelect = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => (
  <Select label="Durée" value={value} onChange={(e) => onChange(+e.target.value)}>
    {[...new Set([...DURATIONS, value])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{duration(d)}</option>)}
  </Select>
);
type Common = { stylists: Stylist[]; services: Service[]; tz: string; onClose: () => void; onDone: () => void };

export function AppointmentSheet({ appointment: a, stylists, services, tz, onClose, onDone }: Common & { appointment: Appointment }) {
  const { run, busy } = useAction(), at = toLocal(a.starts_at, tz), length = Math.round((+new Date(a.ends_at) - +new Date(a.starts_at)) / 60000);
  const [f, setF] = useState({ day: at.day, time: toHHMM(at.minutes), minutes: length, stylist: a.stylist_id, service: a.service_id ?? "", comment: a.comment });
  const [notify, setNotify] = useState(!!a.email);
  const future = +new Date(a.starts_at) > Date.now();
  const patch = async (body: object, ok: string) => { if (await run(() => api(`/api/admin/appointments/${a.id}`, "PATCH", { notify, ...body }), ok)) onDone(); };
  const save = () => patch({
    ...(f.day !== at.day || f.time !== toHHMM(at.minutes) ? { start: iso(f.day, f.time, tz) } : {}),
    ...(f.minutes !== length ? { duration_min: f.minutes } : {}), stylist_id: f.stylist, ...(f.service ? { service_id: f.service } : {}), comment: f.comment,
  }, "Rendez-vous enregistré");
  const next: Status[] = a.status === "pending" ? ["confirmed"] : future ? [] : (["completed", "no_show"] as Status[]).filter((s) => s !== a.status);

  return (
    <Sheet title={`${a.first_name} ${a.last_name}`} onClose={onClose} footer={
      <>
        <Button busy={busy} onClick={save} className="flex-1">Enregistrer</Button>
        {a.status !== "cancelled" && a.status !== "completed" && a.status !== "no_show" && <ConfirmButton busy={busy} confirm="Confirmer l'annulation" onConfirm={() => patch({ status: "cancelled" }, "Rendez-vous annulé, le créneau est libre")}>Annuler le rendez-vous</ConfirmButton>}
        {a.status === "cancelled" && <Button variant="outline" busy={busy} onClick={() => patch({ status: "confirmed" }, "Rendez-vous rétabli")}>Rétablir</Button>}
      </>
    }>
      <div className="flex flex-wrap items-center gap-3"><StatusBadge status={a.status} /><span>{formatDate(a.starts_at, tz)}, {formatTime(a.starts_at, tz)} – {formatTime(a.ends_at, tz)}</span></div>
      <p className="mt-2 text-ash">{a.service_name}, {euros(a.price_cents)}. {a.source === "online" ? "Réservé en ligne" : "Ajouté par le salon"} le {formatDate(a.created_at, tz, { day: "numeric", month: "long" })}.</p>

      <div className="mt-5 space-y-1 bg-mist p-4">
        {a.phone && <a href={`tel:${a.phone.replace(/\s/g, "")}`} className="flex min-h-9 items-center gap-3 hover:underline"><Phone size={17} />{a.phone}</a>}
        {a.email && <a href={`mailto:${a.email}`} className="flex min-h-9 items-center gap-3 break-all hover:underline"><Mail size={17} className="shrink-0" />{a.email}</a>}
        {a.booked_name && (a.booked_name !== `${a.first_name} ${a.last_name}`.trim() || a.booked_phone !== a.phone) && <p className="py-1 text-sm">Saisi à la réservation : {a.booked_name}, {a.booked_phone}</p>}
        {a.notes && <p className="border-t border-line pt-3 text-sm"><span className="font-medium">Note privée :</span> {a.notes}</p>}
        <Link href={`/admin/clients/${a.client_id}`} className="inline-block pt-2 underline underline-offset-4">Fiche et historique</Link>
      </div>

      {next.length > 0 && a.status !== "cancelled" && (
        <div className="mt-5 flex flex-wrap gap-2">
          {next.map((s) => <button key={s} type="button" disabled={busy} onClick={() => patch({ status: s }, `Rendez-vous : ${STATUS[s].toLowerCase()}`)} className={cx("min-h-11 px-4 font-medium hover:brightness-95", STATUS_STYLE[s])}>{s === "confirmed" ? "Confirmer la demande" : s === "completed" ? "Marquer terminé" : "Client absent"}</button>)}
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4">
        <Input label="Date" type="date" value={f.day} onChange={(e) => e.target.value && setF({ ...f, day: e.target.value })} />
        <Input label="Heure" type="time" step={300} value={f.time} onChange={(e) => e.target.value && setF({ ...f, time: e.target.value })} />
        <DurationSelect value={f.minutes} onChange={(minutes) => setF({ ...f, minutes })} />
        <Select label="Coiffeur" value={f.stylist} onChange={(e) => setF({ ...f, stylist: e.target.value })}>
          {stylists.filter((s) => s.active || s.id === a.stylist_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select label="Prestation" wrap="col-span-2" value={f.service} onChange={(e) => { const s = services.find((x) => x.id === e.target.value); setF({ ...f, service: e.target.value, minutes: s?.duration_min ?? f.minutes }); }}>
          {!f.service && <option value="">{a.service_name} (supprimée)</option>}
          {services.filter((s) => s.active || s.id === a.service_id).map((s) => <option key={s.id} value={s.id}>{s.name}, {euros(s.price_cents)}</option>)}
        </Select>
        <Textarea label="Commentaire" wrap="col-span-2" maxLength={500} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
      </div>
      {a.email && future && <div className="mt-3"><Checkbox label="Prévenir le client par e-mail en cas de changement" checked={notify} onChange={(e) => setNotify(e.target.checked)} /></div>}
    </Sheet>
  );
}

export function NewSheet({ stylists, services, tz, onClose, onDone, initial }: Common & { initial?: { stylist: string; day: string; minutes: number } }) {
  const { run, busy, fields } = useAction();
  const active = stylists.filter((s) => s.active);
  const [mode, setMode] = useState<"rdv" | "bloc">("rdv");
  const [stylist, setStylist] = useState(initial?.stylist ?? active[0]?.id ?? "");
  const list = services.filter((s) => s.active && s.stylist_ids.includes(stylist));
  const [service, setService] = useState(list[0]?.id ?? "");
  const [f, setF] = useState({ day: initial?.day ?? today(tz), time: toHHMM(initial?.minutes ?? 600), minutes: list[0]?.duration_min ?? 60, comment: "", reason: "" });
  const [client, setClient] = useState<ClientRow | null>(null);
  const [draft, setDraft] = useState({ first_name: "", last_name: "", phone: "", email: "" });
  const [search, setSearch] = useState(""), [found, setFound] = useState<ClientRow[] | null>(null);
  const [notify, setNotify] = useState(true);

  useEffect(() => {
    if (search.trim().length < 2) { setFound(null); return; }
    const c = new AbortController();
    const t = setTimeout(() => api<ClientRow[]>(`/api/admin/clients?q=${encodeURIComponent(search)}`, "GET", undefined, c.signal).then(setFound).catch(() => {}), 200);
    return () => { clearTimeout(t); c.abort(); };
  }, [search]);

  const changeStylist = (id: string) => {
    setStylist(id);
    const l = services.filter((s) => s.active && s.stylist_ids.includes(id));
    if (!l.some((s) => s.id === service)) { setService(l[0]?.id ?? ""); if (l[0]) setF((x) => ({ ...x, minutes: l[0].duration_min })); }
  };
  const start = () => iso(f.day, f.time, tz);
  const save = async () => {
    const r = mode === "rdv"
      ? await run(() => api("/api/admin/appointments", "POST", { stylist_id: stylist, service_id: service, start: start(), duration_min: f.minutes, comment: f.comment, notify, ...(client ? { client_id: client.id } : { client: draft }) }), "Rendez-vous ajouté")
      : await run(() => api("/api/admin/blocks", "POST", { stylist_id: stylist, start: start(), end: new Date(+new Date(start()) + f.minutes * 60000).toISOString(), reason: f.reason }), "Créneau bloqué");
    if (r) onDone();
  };
  const err = (k: string) => fields[`client.${k}`];

  return (
    <Sheet title={mode === "rdv" ? "Nouveau rendez-vous" : "Bloquer un créneau"} onClose={onClose}
      footer={<Button className="flex-1" busy={busy} disabled={mode === "rdv" && (!service || (!client && !draft.first_name.trim()))} onClick={save}>{mode === "rdv" ? "Ajouter le rendez-vous" : "Bloquer le créneau"}</Button>}>
      <div role="group" aria-label="Type" className="mb-6 grid grid-cols-2 border border-black">
        {(["rdv", "bloc"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cx("min-h-11", mode === m ? "bg-black text-white" : "hover:bg-mist")}>{m === "rdv" ? "Rendez-vous" : "Indisponibilité"}</button>)}
      </div>
      {mode === "rdv" && (
        <section className="mb-6">
          {client ? (
            <div className="flex items-center justify-between gap-3 bg-sandlight p-4"><span className="min-w-0"><span className="block font-medium">{client.first_name} {client.last_name}</span><span className="block truncate text-sm text-ash">{client.phone || client.email}</span></span><Button small variant="quiet" onClick={() => setClient(null)}>Changer</Button></div>
          ) : (
            <>
              <Input label="Chercher un client" type="search" placeholder="Nom, téléphone ou e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
              {found && (
                <ul className="mt-2 divide-y divide-line border border-line">
                  {found.map((c) => <li key={c.id}><button type="button" onClick={() => { setClient(c); setNotify(!!c.email); setSearch(""); }} className="flex w-full justify-between gap-3 px-4 py-3 text-left hover:bg-sandlight"><span>{c.first_name} {c.last_name}</span><span className="text-sm text-ash tabular-nums">{c.phone}</span></button></li>)}
                  {!found.length && <li className="px-4 py-3 text-ash">Aucun client trouvé. Créez sa fiche ci-dessous.</li>}
                </ul>
              )}
              <p className="mt-5 mb-3 font-medium">Ou nouveau client</p>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Prénom" value={draft.first_name} error={err("first_name")} onChange={(e) => setDraft({ ...draft, first_name: e.target.value })} />
                <Input label="Nom" value={draft.last_name} error={err("last_name")} onChange={(e) => setDraft({ ...draft, last_name: e.target.value })} />
                <Input label="Téléphone" type="tel" value={draft.phone} error={err("phone")} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
                <Input label="E-mail" type="email" value={draft.email} error={err("email")} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </div>
            </>
          )}
        </section>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Select label="Coiffeur" wrap={mode === "bloc" ? "col-span-2" : ""} value={stylist} onChange={(e) => changeStylist(e.target.value)}>{active.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        {mode === "rdv" && <Select label="Prestation" value={service} onChange={(e) => { setService(e.target.value); setF({ ...f, minutes: services.find((s) => s.id === e.target.value)!.duration_min }); }}>
          {!list.length && <option value="">Aucune</option>}{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
        <Input label="Date" type="date" value={f.day} onChange={(e) => e.target.value && setF({ ...f, day: e.target.value })} />
        <Input label="Heure" type="time" step={300} value={f.time} onChange={(e) => e.target.value && setF({ ...f, time: e.target.value })} />
        <DurationSelect value={f.minutes} onChange={(minutes) => setF({ ...f, minutes })} />
        {mode === "bloc" ? <Input label="Motif (privé)" wrap="col-span-2" maxLength={120} placeholder="Formation, livraison…" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
          : <Textarea label="Commentaire" wrap="col-span-2" maxLength={500} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />}
      </div>
      {mode === "rdv" && (client?.email || draft.email) && <div className="mt-3"><Checkbox label="Envoyer la confirmation par e-mail" checked={notify} onChange={(e) => setNotify(e.target.checked)} /></div>}
    </Sheet>
  );
}
