"use client";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from "react";
import { api, useLivePlanning } from "@/components/client";
import { Button, Checkbox, ConfirmButton, Sheet, STATUS_STYLE, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { duration, formatDate, formatDay, formatTime, plural, STATUS, WEEKDAYS, type Status } from "@/lib/format";
import { addDays, addMonths, daysBetween, startOfMonth, startOfWeek, toHHMM, toLocal, toUtc } from "@/lib/time";
import type { Appointment, Block, CalendarData, Service, Stylist } from "@/lib/types";
import { AppointmentSheet, NewSheet } from "./appointment-sheet";
import { useAction } from "./common";

type View = "jour" | "semaine" | "mois";
type Column = { key: string; day: string; stylist: Stylist };
type Panel = { kind: "rdv"; a: Appointment } | { kind: "new"; stylist?: string; day?: string; minutes?: number } | { kind: "block"; b: Block } | { kind: "move"; a: Appointment; stylist: string; day: string; minutes: number };
const PX = 1.15; // pixels par minute
const STATUSES = Object.keys(STATUS) as Status[];

export function Calendar({ stylists: all, services, tz, today }: { stylists: Stylist[]; services: Service[]; tz: string; today: string }) {
  const toast = useToast(), stylists = useMemo(() => all.filter((s) => s.active), [all]);
  const [view, setView] = useState<View>("jour"), [date, setDate] = useState(today), [who, setWho] = useState("tous");
  const [hidden, setHidden] = useState<Set<Status>>(new Set(["cancelled"]));
  const [data, setData] = useState<CalendarData | null>(null), [panel, setPanel] = useState<Panel | null>(null);

  const [from, to] = useMemo(() => {
    if (view === "jour") return [date, date];
    if (view === "semaine") return [startOfWeek(date), addDays(startOfWeek(date), 6)];
    return [startOfWeek(startOfMonth(date)), addDays(startOfWeek(addDays(addMonths(date, 1), -1)), 6)];
  }, [view, date]);
  const latest = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const n = ++latest.current; // seule la dernière demande a le droit d'écrire à l'écran
    try {
      const d = await api<CalendarData>(`/api/admin/calendar?from=${from}&to=${to}`, "GET", undefined, signal);
      if (n === latest.current) setData(d);
    } catch (e) { if (n === latest.current && (e as Error).name !== "AbortError") toast((e as Error).message, true); }
  }, [from, to, toast]);
  useEffect(() => { const c = new AbortController(); setData(null); load(c.signal); return () => c.abort(); }, [load]);
  useLivePlanning(() => load());

  const changeView = (v: View) => { setView(v); if (v === "semaine" && who === "tous" && stylists[0]) setWho(stylists[0].id); if (v === "jour") setWho("tous"); };
  const move = (n: number) => setDate(view === "jour" ? addDays(date, n) : view === "semaine" ? addDays(date, 7 * n) : addMonths(date, n));
  const shown = who === "tous" ? stylists : stylists.filter((s) => s.id === who);
  const mine = (a: { stylist_id: string }) => who === "tous" || a.stylist_id === who;
  const appts = (data?.appointments ?? []).filter(mine), visible = appts.filter((a) => !hidden.has(a.status));
  const title = view === "jour" ? formatDay(date, { weekday: "long", day: "numeric", month: "long" }) : view === "mois" ? formatDay(date, { month: "long", year: "numeric" })
    : `${formatDay(from, { day: "numeric", month: from.slice(5, 7) === to.slice(5, 7) ? undefined : "short" })} – ${formatDay(to, { day: "numeric", month: "long", year: "numeric" })}`;
  const columns: Column[] = view === "jour" ? shown.map((s) => ({ key: s.id, day: date, stylist: s }))
    : view === "semaine" ? daysBetween(from, to).flatMap((d) => shown.map((s) => ({ key: d + s.id, day: d, stylist: s }))) : [];
  const done = () => { setPanel(null); load(); };
  const props = { stylists: all, services, tz, onClose: () => setPanel(null), onDone: done };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center">
          <button type="button" aria-label="Période précédente" onClick={() => move(-1)} className="-ml-2 grid size-11 place-items-center hover:bg-line"><ChevronLeft /></button>
          <button type="button" aria-label="Période suivante" onClick={() => move(1)} className="grid size-11 place-items-center hover:bg-line"><ChevronRight /></button>
          <h1 aria-live="polite" className="ml-2 text-2xl leading-tight sm:text-3xl">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <Button small variant="quiet" onClick={() => setDate(today)} disabled={date === today}>Aujourd'hui</Button>
          <div role="group" aria-label="Vue" className="flex border border-line bg-white">
            {(["jour", "semaine", "mois"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => changeView(v)} className={cx("min-h-10 px-3 text-sm capitalize sm:px-4", view === v ? "bg-black text-white" : "hover:bg-mist")}>{v}</button>)}
          </div>
          <select aria-label="Coiffeur affiché" value={who} onChange={(e) => setWho(e.target.value)} className="min-h-10 border border-line bg-white px-3 !text-sm">
            <option value="tous">Toute l'équipe</option>{stylists.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <Button small onClick={() => setPanel({ kind: "new", day: view === "jour" ? date : undefined, stylist: who === "tous" ? undefined : who })}>Ajouter</Button>
        </div>
      </div>
      <div role="group" aria-label="Statuts affichés" className="mb-4 flex flex-wrap gap-2 text-sm">
        {STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={!hidden.has(s)} onClick={() => { const h = new Set(hidden); h.has(s) ? h.delete(s) : h.add(s); setHidden(h); }}
            className={cx("min-h-8 px-2.5 font-medium", STATUS_STYLE[s], hidden.has(s) && "opacity-45 line-through")}>{STATUS[s]} {data ? appts.filter((a) => a.status === s).length : ""}</button>
        ))}
        <span className="hatch-dark inline-flex min-h-8 items-center px-2.5 text-white">Bloqué</span>
        <span className="hatch inline-flex min-h-8 items-center bg-line px-2.5">Fermé</span>
      </div>

      {view === "mois"
        ? <Month from={from} to={to} month={date.slice(0, 7)} today={today} tz={tz} data={data} appts={visible} shown={shown} onDay={(d) => { setDate(d); setView("jour"); }} onOpen={(a) => setPanel({ kind: "rdv", a })} />
        : <Grid view={view} columns={columns} tz={tz} today={today} data={data} appts={visible} onPanel={setPanel} onDay={(d) => { setDate(d); setView("jour"); }} />}

      {panel?.kind === "rdv" && <AppointmentSheet key={panel.a.id} appointment={panel.a} {...props} />}
      {panel?.kind === "new" && <NewSheet {...props} initial={{ stylist: panel.stylist ?? stylists[0]?.id, day: panel.day ?? today, minutes: panel.minutes ?? 600 }} />}
      {panel?.kind === "block" && <BlockSheet block={panel.b} stylist={all.find((s) => s.id === panel.b.stylist_id)?.name ?? ""} tz={tz} onClose={props.onClose} onDone={done} />}
      {panel?.kind === "move" && <MoveSheet {...panel} from={all.find((s) => s.id === panel.a.stylist_id)?.name ?? ""} to={all.find((s) => s.id === panel.stylist)?.name ?? ""} tz={tz} onClose={props.onClose} onDone={done} />}
    </>
  );
}

function Grid({ view, columns, tz, today, data, appts, onPanel, onDay }: {
  view: View; columns: Column[]; tz: string; today: string; data: CalendarData | null; appts: Appointment[]; onPanel: (p: Panel) => void; onDay: (d: string) => void;
}) {
  const place = useCallback((s: string, e: string, day: string): [number, number] => {
    const a = toLocal(s, tz), b = toLocal(e, tz);
    return [a.day < day ? 0 : a.minutes, b.day > day ? 1440 : b.minutes];
  }, [tz]);
  const [top, bottom] = useMemo(() => {
    const m: number[] = [540, 1080];
    for (const c of columns) for (const w of data?.hours[c.stylist.id]?.[c.day] ?? []) m.push(...w);
    for (const a of appts) { m.push(toLocal(a.starts_at, tz).minutes, toLocal(a.ends_at, tz).minutes); }
    return [Math.floor(Math.min(...m) / 60) * 60 - 0, Math.min(1440, Math.ceil(Math.max(...m) / 60) * 60 + 60)];
  }, [columns, data, appts, tz]);
  const hours = Array.from({ length: (bottom - top) / 60 }, (_, i) => top + i * 60), y = (m: number) => (m - top) * PX;

  const [now, setNow] = useState<{ day: string; minutes: number } | null>(null);
  useEffect(() => { const f = () => setNow(toLocal(new Date(), tz)); f(); const t = setInterval(f, 60000); return () => clearInterval(t); }, [tz]);

  // Glisser-déposer à la souris ou au stylet ; au doigt, le geste reste réservé au défilement et l'on déplace depuis la fiche.
  const cols = useRef(new Map<string, HTMLDivElement>());
  const [drag, setDrag] = useState<{ a: Appointment; col: string; minutes: number; length: number } | null>(null);
  const justDragged = useRef(false);
  const startDrag = (e: RPointer<HTMLButtonElement>, a: Appointment) => {
    if (e.pointerType === "touch" || e.button !== 0 || !["pending", "confirmed"].includes(a.status)) return;
    const [s, end] = [toLocal(a.starts_at, tz).minutes, toLocal(a.ends_at, tz).minutes], grab = e.clientY, x0 = e.clientX;
    let target: { col: string; minutes: number } | null = null;
    const onMove = (m: PointerEvent) => {
      if (!target && Math.hypot(m.clientY - grab, m.clientX - x0) < 6) return;
      for (const [key, el] of cols.current) {
        const r = el.getBoundingClientRect();
        if (m.clientX < r.left || m.clientX >= r.right) continue;
        const minutes = Math.max(top, Math.min(bottom - (end - s), Math.round((s + (m.clientY - grab) / PX) / 15) * 15));
        target = { col: key, minutes };
        setDrag({ a, ...target, length: end - s });
      }
    };
    const stop = (commit: boolean) => {
      removeEventListener("pointermove", onMove); removeEventListener("pointerup", up); removeEventListener("keydown", key); removeEventListener("pointercancel", cancel);
      setDrag(null);
      if (!target) return;
      justDragged.current = true; setTimeout(() => { justDragged.current = false; }, 0);
      const c = columns.find((k) => k.key === target!.col);
      if (commit && c && (target.minutes !== s || c.stylist.id !== a.stylist_id || c.day !== toLocal(a.starts_at, tz).day)) onPanel({ kind: "move", a, stylist: c.stylist.id, day: c.day, minutes: target.minutes });
    };
    const up = () => stop(true), cancel = () => stop(false), key = (k: KeyboardEvent) => { if (k.key === "Escape") stop(false); };
    addEventListener("pointermove", onMove); addEventListener("pointerup", up); addEventListener("pointercancel", cancel); addEventListener("keydown", key);
  };

  if (!columns.length) return <p className="bg-white p-6">Ajoutez un coiffeur dans « Équipe » pour afficher son planning.</p>;
  const team = new Set(columns.map((c) => c.stylist.id)).size > 1;
  const min = view === "jour" ? "9.5rem" : team ? "4.2rem" : "7rem";
  return (
    <div className="overflow-auto bg-white outline outline-line md:max-h-[calc(100dvh-13rem)]" aria-busy={!data}>
      <div className="grid" style={{ gridTemplateColumns: `3.25rem repeat(${columns.length}, minmax(${min}, 1fr))` }}>
        <div className="sticky top-0 left-0 z-20 border-b border-line bg-white" />
        {columns.map((c, i) => {
          const w = data?.hours[c.stylist.id]?.[c.day] ?? [], firstOfDay = !i || columns[i - 1].day !== c.day;
          const taken = [...(data?.appointments ?? []).filter((a) => a.status !== "cancelled"), ...(data?.blocks ?? [])].filter((a) => a.stylist_id === c.stylist.id && toLocal(a.starts_at, tz).day <= c.day && toLocal(a.ends_at, tz).day >= c.day)
            .map((a) => place(a.starts_at, a.ends_at, c.day));
          const free = w.reduce((n, [a, b]) => n + b - a - taken.reduce((k, [s, e]) => k + Math.max(0, Math.min(e, b) - Math.max(s, a)), 0), 0);
          const off = data?.timeOff[c.stylist.id]?.[c.day];
          return (
            <div key={c.key} className={cx("sticky top-0 z-10 overflow-hidden border-b border-line bg-white px-2 py-2.5", firstOfDay ? "border-l border-l-ash/50" : "border-l")}>
              {view === "jour" ? <p className="truncate font-medium">{c.stylist.name}</p>
                : <button type="button" onClick={() => onDay(c.day)} className={cx("block max-w-full truncate font-medium hover:underline", !firstOfDay && "invisible")}><span className={cx(c.day === today && "bg-black px-1.5 text-white")}>{formatDay(c.day, { weekday: "short", day: "numeric" })}</span></button>}
              <p className="truncate text-sm text-ash">{view === "semaine" && team ? c.stylist.name.split(" ")[0] : !data ? "…" : off ?? (w.length ? (free > 0 ? `${duration(free)} libres` : "Complet") : "Fermé")}</p>
            </div>
          );
        })}
        <div className="sticky left-0 z-10 bg-white" style={{ height: (bottom - top) * PX }}>
          {hours.map((h, i) => <span key={h} className="absolute right-2 text-xs text-ash tabular-nums" style={{ top: y(h) - (i ? 8 : -2) }}>{toHHMM(h)}</span>)}
        </div>
        {columns.map((c, i) => {
          const mine = appts.filter((a) => a.stylist_id === c.stylist.id && toLocal(a.starts_at, tz).day === c.day);
          const ghosts = mine.some((a) => a.status === "cancelled");
          const blocks = (data?.blocks ?? []).filter((b) => b.stylist_id === c.stylist.id && toLocal(b.starts_at, tz).day <= c.day && toLocal(b.ends_at, tz).day >= c.day);
          return (
            <div key={c.key} ref={(el) => { el ? cols.current.set(c.key, el) : cols.current.delete(c.key); }} title="Cliquer pour ajouter"
              className={cx("hatch relative cursor-copy bg-mist", !i || columns[i - 1].day !== c.day ? "border-l border-l-ash/50" : "border-l border-line")}
              onClick={(e) => {
                if (justDragged.current || (e.target as HTMLElement).closest("button")) return;
                const m = top + (e.clientY - e.currentTarget.getBoundingClientRect().top) / PX;
                onPanel({ kind: "new", stylist: c.stylist.id, day: c.day, minutes: Math.floor(m / 15) * 15 });
              }}>
              {(data?.hours[c.stylist.id]?.[c.day] ?? []).map(([a, b]) => <div key={a} className="absolute inset-x-0 bg-white" style={{ top: y(a), height: (b - a) * PX }} />)}
              {hours.map((h) => <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-line" style={{ top: y(h) }} />)}
              {blocks.map((b) => {
                const [s, e] = place(b.starts_at, b.ends_at, c.day);
                return <button key={b.id} type="button" onClick={() => onPanel({ kind: "block", b })} className="hatch-dark absolute inset-x-1 flex flex-col items-stretch justify-start overflow-hidden px-2 py-1 text-left text-sm text-white hover:brightness-125" style={{ top: y(Math.max(s, top)) + 1, height: (Math.min(e, bottom) - Math.max(s, top)) * PX - 2 }}><span className="flex items-center gap-1.5"><Lock size={13} className="shrink-0" /><span className="truncate">{b.reason || "Bloqué"}</span></span></button>;
              })}
              {mine.map((a) => {
                const [s, e] = place(a.starts_at, a.ends_at, c.day), h = (e - s) * PX - 2, gone = a.status === "cancelled";
                return (
                  <button key={a.id} type="button" onPointerDown={(ev) => startDrag(ev, a)} onClick={() => { if (!justDragged.current) onPanel({ kind: "rdv", a }); }}
                    aria-label={`${formatTime(a.starts_at, tz)}, ${a.first_name} ${a.last_name}, ${a.service_name}, ${STATUS[a.status]}`}
                    className={cx("absolute flex flex-col items-stretch justify-start overflow-hidden px-2 text-left text-sm leading-tight transition-[filter] select-none hover:brightness-95", h > 36 ? "py-1.5" : "py-0.5", STATUS_STYLE[a.status], drag?.a.id === a.id && "opacity-40", gone && "line-through")}
                    style={{ top: y(s) + 1, height: h, left: gone ? "68%" : 4, right: ghosts && !gone ? "34%" : 4 }}>
                    <span className="block truncate font-medium">{h <= 36 && <span className="font-normal tabular-nums">{formatTime(a.starts_at, tz)} </span>}{a.first_name} {a.last_name}</span>
                    {h > 36 && <span className="block truncate tabular-nums">{formatTime(a.starts_at, tz)} – {formatTime(a.ends_at, tz)}</span>}
                    {h > 54 && <span className="block truncate">{a.service_name}</span>}
                  </button>
                );
              })}
              {drag?.col === c.key && <div className="pointer-events-none absolute inset-x-1 z-10 bg-black px-2 py-1 text-sm text-white" style={{ top: y(drag.minutes), height: drag.length * PX }}>{toHHMM(drag.minutes)} {drag.a.first_name}</div>}
              {now?.day === c.day && now.minutes >= top && now.minutes <= bottom && <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-bad" style={{ top: y(now.minutes) }} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Month({ from, to, month, today, tz, data, appts, shown, onDay, onOpen }: {
  from: string; to: string; month: string; today: string; tz: string; data: CalendarData | null; appts: Appointment[]; shown: Stylist[]; onDay: (d: string) => void; onOpen: (a: Appointment) => void;
}) {
  const byDay = useMemo(() => {
    const m: Record<string, Appointment[]> = {};
    for (const a of appts) (m[toLocal(a.starts_at, tz).day] ??= []).push(a);
    return m;
  }, [appts, tz]);
  return (
    <div className="grid grid-cols-7 gap-px bg-line outline outline-line" aria-busy={!data}>
      {WEEKDAYS.map((w) => <p key={w} className="bg-white px-2 py-2 text-sm text-ash">{w.slice(0, 3)}</p>)}
      {daysBetween(from, to).map((d) => {
        const list = byDay[d] ?? [], open = shown.some((s) => data?.hours[s.id]?.[d]?.length);
        return (
          <div key={d} className={cx("min-h-20 min-w-0 p-1 sm:min-h-32 sm:p-1.5", open || !data ? "bg-white" : "hatch bg-mist", !d.startsWith(month) && "opacity-45")}>
            <button type="button" onClick={() => onDay(d)} aria-label={`${formatDay(d)}, ${plural(list.length, "rendez-vous", "rendez-vous")}`} className="flex w-full flex-wrap items-center justify-between gap-1 px-1 hover:bg-sandlight">
              <span className={cx("grid h-7 min-w-7 place-items-center tabular-nums", d === today && "bg-black text-white")}>{+d.slice(8)}</span>
              {list.length > 0 && <span className="text-sm text-ash"><span className="sm:hidden">{list.length}</span><span className="max-sm:hidden">{list.length} rdv</span></span>}
            </button>
            <div className="mt-1 space-y-0.5 max-sm:hidden">
              {list.slice(0, 3).map((a) => <button key={a.id} type="button" onClick={() => onOpen(a)} className={cx("block w-full truncate px-1.5 py-0.5 text-left text-xs hover:brightness-95", STATUS_STYLE[a.status])}><span className="tabular-nums">{formatTime(a.starts_at, tz)}</span> {a.first_name}</button>)}
              {list.length > 3 && <button type="button" onClick={() => onDay(d)} className="px-1.5 text-xs text-ash hover:underline">{plural(list.length - 3, "autre")}</button>}
            </div>
            <div className="mt-1 flex flex-wrap gap-0.5 px-1 sm:hidden" aria-hidden>{list.slice(0, 8).map((a) => <span key={a.id} className={cx("size-2", STATUS_STYLE[a.status], a.status === "confirmed" && "!bg-ok", a.status === "pending" && "!bg-wait")} />)}</div>
          </div>
        );
      })}
    </div>
  );
}

function BlockSheet({ block: b, stylist, tz, onClose, onDone }: { block: Block; stylist: string; tz: string; onClose: () => void; onDone: () => void }) {
  const { run, busy } = useAction();
  return (
    <Sheet title="Créneau bloqué" onClose={onClose} footer={<ConfirmButton busy={busy} confirm="Oui, rouvrir ce créneau" className="flex-1" onConfirm={async () => { if (await run(() => api(`/api/admin/blocks/${b.id}`, "DELETE"), "Créneau rouvert à la réservation")) onDone(); }}>Débloquer</ConfirmButton>}>
      <p className="font-display text-2xl">{formatDate(b.starts_at, tz)}</p>
      <p className="mt-1 text-lg">{formatTime(b.starts_at, tz)} – {formatTime(b.ends_at, tz)}, {stylist}</p>
      {b.reason && <p className="mt-4 bg-mist p-4">{b.reason}</p>}
      <p className="mt-4 text-ash">Tant qu'il est bloqué, aucun client ne peut réserver sur ce créneau.</p>
    </Sheet>
  );
}

function MoveSheet({ a, stylist, day, minutes, from, to, tz, onClose, onDone }: { a: Appointment; stylist: string; day: string; minutes: number; from: string; to: string; tz: string; onClose: () => void; onDone: () => void }) {
  const { run, busy } = useAction(), [notify, setNotify] = useState(!!a.email);
  const start = toUtc(day, minutes, tz);
  return (
    <Sheet title="Déplacer ce rendez-vous ?" onClose={onClose} footer={
      <><Button className="flex-1" busy={busy} onClick={async () => { if (await run(() => api(`/api/admin/appointments/${a.id}`, "PATCH", { start: start.toISOString(), stylist_id: stylist, notify }), "Rendez-vous déplacé")) onDone(); }}>Déplacer</Button>
        <Button variant="quiet" onClick={onClose}>Laisser à sa place</Button></>
    }>
      <p className="text-lg font-medium">{a.first_name} {a.last_name}, {a.service_name}</p>
      <dl className="mt-5 divide-y divide-line border-y border-line">
        <div className="py-4 text-ash"><dt className="text-sm">Avant</dt><dd>{formatDate(a.starts_at, tz)} à {formatTime(a.starts_at, tz)}, {from}</dd></div>
        <div className="py-4"><dt className="text-sm">Après</dt><dd className="font-display text-xl">{formatDate(start, tz)} à {formatTime(start, tz)}, {to}</dd></div>
      </dl>
      {a.email && <div className="mt-3"><Checkbox label="Prévenir le client par e-mail" checked={notify} onChange={(e) => setNotify(e.target.checked)} /></div>}
    </Sheet>
  );
}
