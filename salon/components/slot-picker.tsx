"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatDay, plural, WEEKDAYS } from "@/lib/format";
import { addDays, addMonths, daysBetween, startOfMonth, startOfWeek } from "@/lib/time";
import type { Slot } from "@/lib/types";
import { api, useLivePlanning } from "./client";
import { cx } from "@/lib/cx";

/** Calendrier du mois puis horaires réellement libres. `query` : paramètres de /api/public/availability. */
export function SlotPicker({ query, today, maxDays, selected, onSelect, onLost }: {
  query: string; today: string; maxDays: number; selected: string | null; onSelect: (s: Slot, day: string) => void; onLost?: () => void;
}) {
  const last = addDays(today, maxDays);
  const [month, setMonth] = useState(startOfMonth(today));
  const [day, setDay] = useState<string | null>(null);
  const [days, setDays] = useState<Record<string, Slot[]> | null>(null);
  const [error, setError] = useState("");
  const chosen = useRef({ selected, onLost, day });
  useEffect(() => { chosen.current = { selected, onLost, day }; });
  const auto = useRef(true); // avance seul jusqu'au premier mois ouvert
  const times = useRef<HTMLDivElement>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const to = addDays(addMonths(month, 1), -1);
      const r = await api<{ days: Record<string, Slot[]> }>(`/api/public/availability?${query}&from=${month}&to=${to}`, "GET", undefined, signal);
      setError(""); setDays(r.days);
      const first = Object.keys(r.days).find((d) => r.days[d].length);
      if (!first && auto.current && addMonths(month, 1) <= last) { setMonth(addMonths(month, 1)); return; }
      auto.current = false;
      const c = chosen.current;
      if (!c.day || !r.days[c.day]) setDay(first ?? null);
      if (c.selected && c.day && r.days[c.day] && !r.days[c.day].some((s) => s.iso === c.selected)) c.onLost?.();
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    }
  }, [month, query, last]);

  useEffect(() => { const c = new AbortController(); setDays(null); load(c.signal); return () => c.abort(); }, [load]);
  useLivePlanning(() => load());

  const grid = useMemo(() => daysBetween(startOfWeek(month), addDays(startOfWeek(addDays(addMonths(month, 1), -1)), 6)), [month]);
  const slots = (day && days?.[day]) || [];
  const groups = [["Matin", slots.filter((s) => s.time < "12:00")], ["Après-midi", slots.filter((s) => s.time >= "12:00" && s.time < "17:00")], ["Soir", slots.filter((s) => s.time >= "17:00")]] as const;
  const go = (n: number) => { auto.current = false; setDay(null); setMonth(addMonths(month, n)); };

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xl" aria-live="polite">{formatDay(month, { month: "long", year: "numeric" })}</h3>
          <div className="flex">
            <button type="button" aria-label="Mois précédent" disabled={month <= startOfMonth(today)} onClick={() => go(-1)} className="grid size-11 place-items-center hover:bg-mist disabled:opacity-25"><ChevronLeft /></button>
            <button type="button" aria-label="Mois suivant" disabled={addMonths(month, 1) > last} onClick={() => go(1)} className="grid size-11 place-items-center hover:bg-mist disabled:opacity-25"><ChevronRight /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((w) => <span key={w} className="pb-1 text-sm text-ash" aria-label={w}>{w.slice(0, 3)}</span>)}
          {grid.map((d) => {
            if (!d.startsWith(month.slice(0, 7))) return <span key={d} />;
            const n = days?.[d]?.length ?? 0;
            return (
              <button key={d} type="button" disabled={!n} aria-pressed={d === day} aria-label={`${formatDay(d)}, ${n ? plural(n, "horaire libre", "horaires libres") : "complet ou fermé"}`}
                onClick={() => { setDay(d); if (matchMedia("(max-width: 1023px)").matches) times.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                className={cx("aspect-square text-base tabular-nums transition-colors", d === day ? "bg-black text-white" : n ? "bg-sandlight font-medium hover:bg-sand" : "text-ash/50", !days && "animate-pulse", d === today && "underline underline-offset-4")}>
                {+d.slice(8)}
              </button>
            );
          })}
        </div>
      </div>
      <div ref={times} className="min-h-48 scroll-mt-24">
        {error ? <p role="alert" className="bg-badbg p-4 text-bad">{error} <button className="underline" onClick={() => load()}>Réessayer</button></p>
          : !days ? <p className="text-ash">Recherche des horaires libres…</p>
          : !day ? <p className="bg-mist p-5">Aucun horaire libre ce mois-ci. Regardez le mois suivant ou choisissez un autre coiffeur.</p>
          : (
            <>
              <h3 className="mb-4 text-xl">{formatDay(day)}</h3>
              {!slots.length && <p className="bg-mist p-5">Cette journée vient de se remplir. Choisissez une autre date.</p>}
              {groups.map(([name, list]) => list.length > 0 && (
                <div key={name} className="mb-5">
                  <p className="mb-2 text-sm text-ash">{name}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {list.map((s) => (
                      <button key={s.iso} type="button" aria-pressed={s.iso === selected} onClick={() => onSelect(s, day)}
                        className={cx("min-h-11 border tabular-nums transition-colors", s.iso === selected ? "border-black bg-black text-white" : "border-line hover:border-black")}>
                        {s.time}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
      </div>
    </div>
  );
}
