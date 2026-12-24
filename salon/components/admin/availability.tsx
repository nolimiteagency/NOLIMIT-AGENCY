"use client";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "@/components/client";
import { Button, Checkbox, Input, Switch, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { duration, formatDate, formatDay, formatTime, plural, WEEKDAYS } from "@/lib/format";
import { toMinutes, toUtc } from "@/lib/time";
import type { Appointment, Block, SpecialDay, Stylist, TimeOff, WorkDay } from "@/lib/types";
import { PageTitle, useAction } from "./common";

type Data = { week: WorkDay[]; special: SpecialDay[]; timeOff: TimeOff[]; blocks: Block[]; conflicts: Appointment[] };
const time = "min-h-11 w-[8.2rem] border border-line bg-white px-2 tabular-nums";
const problem = (d: WorkDay) => !d.is_open ? "" : d.starts >= d.ends ? "La fin doit suivre le début."
  : d.break_start && d.break_end && (d.break_start >= d.break_end || d.break_start < d.starts || d.break_end > d.ends) ? "La pause doit tenir dans la journée." : "";
const worked = (d: WorkDay) => !d.is_open ? 0 : toMinutes(d.ends) - toMinutes(d.starts) - (d.break_start && d.break_end ? toMinutes(d.break_end) - toMinutes(d.break_start) : 0);

export function Availability({ stylists, tz, today }: { stylists: Stylist[]; tz: string; today: string }) {
  const [who, setWho] = useState(stylists[0]?.id ?? ""), [data, setData] = useState<Data | null>(null), [week, setWeek] = useState<WorkDay[]>([]);
  const { run, busy } = useAction(), toast = useToast();
  const load = useCallback(async (keepWeek?: boolean) => {
    if (!who) return;
    try { const d = await api<Data>(`/api/admin/availability/${who}`); setData(d); if (!keepWeek) setWeek(d.week); } catch (e) { toast((e as Error).message, true); }
  }, [who, toast]);
  useEffect(() => { setData(null); load(); }, [load]);
  if (!who) return <><PageTitle title="Mes disponibilités" /><p className="bg-white p-6">Ajoutez d'abord un coiffeur dans <Link className="underline" href="/admin/equipe">Équipe</Link>.</p></>;

  const dirty = !!data && JSON.stringify(week) !== JSON.stringify(data.week), invalid = week.some(problem);
  const set = (i: number, p: Partial<WorkDay>) => setWeek(week.map((d, j) => (j === i ? { ...d, ...p } : d)));
  const act = async (fn: () => Promise<unknown>, ok: string) => { const r = await run(fn, ok); if (r) await load(true); return !!r; };
  const remove = (path: string, id: string, ok: string) => act(() => api(`/api/admin/${path}/${id}`, "DELETE"), ok);
  const saveWeek = async () => { if (await run(() => api(`/api/admin/availability/${who}`, "PUT", week), "Horaires enregistrés, les créneaux sont à jour")) load(); };

  return (
    <>
      <PageTitle title="Mes disponibilités" />
      {stylists.length > 1 && (
        <div role="group" aria-label="Coiffeur" className="mb-6 flex flex-wrap gap-2">
          {stylists.map((s) => <button key={s.id} type="button" aria-pressed={s.id === who} onClick={() => { if (!dirty || window.confirm("Les horaires modifiés ne sont pas enregistrés. Changer de coiffeur quand même ?")) setWho(s.id); }} className={cx("min-h-11 px-4", s.id === who ? "bg-black text-white" : "bg-white hover:bg-sandlight")}>{s.name}</button>)}
        </div>
      )}
      {!data ? <p className="text-ash">Chargement des horaires…</p> : (
        <>
          {data.conflicts.length > 0 && (
            <section className="mb-6 bg-waitbg p-5 text-wait">
              <h2 className="text-xl">{plural(data.conflicts.length, "rendez-vous tombe", "rendez-vous tombent")} hors des horaires de travail</h2>
              <p className="mt-1">Ces rendez-vous sont maintenus. Déplacez-les ou annulez-les depuis le calendrier.</p>
              <ul className="mt-3 space-y-1">{data.conflicts.slice(0, 6).map((a) => <li key={a.id}>{formatDate(a.starts_at, tz)} à {formatTime(a.starts_at, tz)} : {a.first_name} {a.last_name}</li>)}</ul>
              {data.conflicts.length > 6 && <p className="mt-1">Et {data.conflicts.length - 6} autres.</p>}
              <Link href="/admin/calendrier" className="mt-3 inline-block underline underline-offset-4">Ouvrir le calendrier</Link>
            </section>
          )}
          <section className="bg-white">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-3"><h2 className="text-2xl">Semaine type</h2><p className="text-ash">{duration(week.reduce((n, d) => n + Math.max(0, worked(d)), 0))} de travail par semaine</p></div>
            <ul className="divide-y divide-line border-t border-line">
              {week.map((d, i) => (
                <li key={d.weekday} className={cx("grid items-center gap-x-6 gap-y-2 px-5 py-3 lg:grid-cols-[11rem_auto_1fr]", !d.is_open && "bg-mist/60")}>
                  <Switch checked={d.is_open} onChange={(v) => set(i, { is_open: v })} label={WEEKDAYS[i]} />
                  {d.is_open ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="time" step={300} aria-label={`${WEEKDAYS[i]}, début`} value={d.starts} onChange={(e) => e.target.value && set(i, { starts: e.target.value })} className={time} />
                        <span>à</span>
                        <input type="time" step={300} aria-label={`${WEEKDAYS[i]}, fin`} value={d.ends} onChange={(e) => e.target.value && set(i, { ends: e.target.value })} className={time} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <Checkbox label="Pause" checked={!!d.break_start} onChange={(e) => set(i, e.target.checked ? { break_start: "12:30", break_end: "13:30" } : { break_start: null, break_end: null })} />
                        {d.break_start && <span className="flex items-center gap-2">
                          <input type="time" step={300} aria-label={`${WEEKDAYS[i]}, début de pause`} value={d.break_start} onChange={(e) => e.target.value && set(i, { break_start: e.target.value })} className={time} />
                          <span>à</span>
                          <input type="time" step={300} aria-label={`${WEEKDAYS[i]}, fin de pause`} value={d.break_end ?? ""} onChange={(e) => e.target.value && set(i, { break_end: e.target.value })} className={time} />
                        </span>}
                      </div>
                      {problem(d) && <p role="alert" className="text-bad lg:col-span-3">{problem(d)}</p>}
                    </>
                  ) : <p className="text-ash lg:col-span-2">Fermé</p>}
                </li>
              ))}
            </ul>
            <div className={cx("flex flex-wrap items-center gap-4 border-t border-line p-5", dirty && "sticky bottom-16 z-10 bg-sandlight md:bottom-0")}>
              <Button onClick={saveWeek} busy={busy} disabled={!dirty || invalid}>Enregistrer les horaires</Button>
              {dirty && <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setWeek(data.week)}>Annuler les modifications</button>}
            </div>
          </section>

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-3">
            <Card title="Congés et jours de repos" empty="Aucun congé prévu." items={data.timeOff.map((t) => ({ id: t.id, title: t.first_day === t.last_day ? formatDay(t.first_day) : `${formatDay(t.first_day, { day: "numeric", month: "short" })} au ${formatDay(t.last_day, { day: "numeric", month: "short", year: "numeric" })}`, sub: t.reason }))}
              onRemove={(id) => remove("time-off", id, "Congé supprimé")}>
              <TimeOffForm today={today} busy={busy} onSave={(b) => act(() => api("/api/admin/time-off", "POST", { stylist_id: who, ...b }), "Congé ajouté, ces jours sont fermés à la réservation")} />
            </Card>
            <Card title="Horaires exceptionnels" empty="Aucun horaire particulier." items={data.special.map((s) => ({ id: s.id, title: formatDay(s.day), sub: `${s.starts} – ${s.ends}${s.break_start ? `, pause ${s.break_start} – ${s.break_end}` : ""}` }))}
              onRemove={(id) => remove("special-hours", id, "Horaire supprimé, la semaine type s'applique")}>
              <SpecialForm today={today} busy={busy} onSave={(b) => act(() => api("/api/admin/special-hours", "POST", { stylist_id: who, ...b }), "Horaire exceptionnel enregistré")} />
            </Card>
            <Card title="Indisponibilités ponctuelles" empty="Aucun créneau bloqué." items={data.blocks.map((b) => ({ id: b.id, title: formatDate(b.starts_at, tz, { weekday: "short", day: "numeric", month: "long" }), sub: `${formatTime(b.starts_at, tz)} – ${formatTime(b.ends_at, tz)}${b.reason ? `, ${b.reason}` : ""}` }))}
              onRemove={(id) => remove("blocks", id, "Créneau rouvert à la réservation")}>
              <BlockForm today={today} busy={busy} onSave={(b) => act(() => api("/api/admin/blocks", "POST", { stylist_id: who, start: toUtc(b.day, toMinutes(b.from), tz).toISOString(), end: toUtc(b.day, toMinutes(b.to), tz).toISOString(), reason: b.reason }), "Créneau bloqué")} />
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function Card({ title, empty, items, onRemove, children }: { title: string; empty: string; items: { id: string; title: string; sub: string }[]; onRemove: (id: string) => void; children: ReactNode }) {
  return (
    <section className="bg-white p-5">
      <h2 className="text-2xl">{title}</h2>
      {items.length === 0 ? <p className="mt-3 text-ash">{empty}</p> : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {items.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><span className="block font-medium">{i.title}</span><span className="block text-sm break-words text-ash">{i.sub}</span></span>
            <button type="button" aria-label={`Supprimer : ${i.title}`} onClick={() => onRemove(i.id)} className="grid size-11 shrink-0 place-items-center text-ash hover:bg-badbg hover:text-bad"><Trash2 size={18} /></button></li>)}
        </ul>
      )}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function TimeOffForm({ today, busy, onSave }: { today: string; busy: boolean; onSave: (b: { first_day: string; last_day: string; reason: string }) => Promise<boolean> }) {
  const blank = { first_day: "", last_day: "", reason: "" }, [f, setF] = useState(blank);
  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={async (e) => { e.preventDefault(); if (await onSave({ ...f, last_day: f.last_day || f.first_day })) setF(blank); }}>
      <Input label="Premier jour" type="date" min={today} required value={f.first_day} onChange={(e) => setF({ ...f, first_day: e.target.value, last_day: f.last_day && f.last_day < e.target.value ? e.target.value : f.last_day })} />
      <Input label="Dernier jour" type="date" min={f.first_day || today} value={f.last_day} onChange={(e) => setF({ ...f, last_day: e.target.value })} />
      <Input label="Motif (privé)" wrap="col-span-2" maxLength={120} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
      <Button type="submit" variant="outline" small disabled={busy || !f.first_day} className="col-span-2">Ajouter un congé</Button>
    </form>
  );
}
function SpecialForm({ today, busy, onSave }: { today: string; busy: boolean; onSave: (b: { day: string; starts: string; ends: string; break_start: string | null; break_end: string | null }) => Promise<boolean> }) {
  const [f, setF] = useState({ day: "", starts: "09:00", ends: "18:00", pause: false, a: "12:30", b: "13:30" });
  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={async (e) => { e.preventDefault(); if (await onSave({ day: f.day, starts: f.starts, ends: f.ends, break_start: f.pause ? f.a : null, break_end: f.pause ? f.b : null })) setF({ ...f, day: "" }); }}>
      <Input label="Date" type="date" min={today} required wrap="col-span-2" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
      <Input label="Début" type="time" step={300} required value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} />
      <Input label="Fin" type="time" step={300} required value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} />
      <div className="col-span-2"><Checkbox label="Avec une pause" checked={f.pause} onChange={(e) => setF({ ...f, pause: e.target.checked })} /></div>
      {f.pause && <><Input label="Début de pause" type="time" step={300} required value={f.a} onChange={(e) => setF({ ...f, a: e.target.value })} /><Input label="Fin de pause" type="time" step={300} required value={f.b} onChange={(e) => setF({ ...f, b: e.target.value })} /></>}
      <Button type="submit" variant="outline" small disabled={busy || !f.day} className="col-span-2">Ajouter cet horaire</Button>
    </form>
  );
}
function BlockForm({ today, busy, onSave }: { today: string; busy: boolean; onSave: (b: { day: string; from: string; to: string; reason: string }) => Promise<boolean> }) {
  const [f, setF] = useState({ day: "", from: "14:00", to: "15:00", reason: "" });
  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={async (e) => { e.preventDefault(); if (await onSave(f)) setF({ ...f, day: "", reason: "" }); }}>
      <Input label="Date" type="date" min={today} required wrap="col-span-2" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
      <Input label="De" type="time" step={300} required value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
      <Input label="À" type="time" step={300} required value={f.to} error={f.from && f.to && f.from >= f.to ? "Doit suivre le début." : undefined} onChange={(e) => setF({ ...f, to: e.target.value })} />
      <Input label="Motif (privé)" wrap="col-span-2" maxLength={120} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
      <Button type="submit" variant="outline" small disabled={busy || !f.day || f.from >= f.to} className="col-span-2">Bloquer ce créneau</Button>
    </form>
  );
}
