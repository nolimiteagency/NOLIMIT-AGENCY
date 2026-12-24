"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useLivePlanning } from "@/components/client";
import { Button, Photo, STATUS_STYLE, StatusBadge } from "@/components/ui";
import { cx } from "@/lib/cx";
import { duration, euros, formatDate, formatDay, formatTime, plural, STATUS } from "@/lib/format";
import type { loadDashboard } from "@/lib/dashboard";
import { addDays, toHHMM, toLocal } from "@/lib/time";
import type { Appointment, CalendarData, Service, Stylist } from "@/lib/types";
import { AppointmentSheet, NewSheet } from "./appointment-sheet";
import { useAction } from "./common";

type Data = Awaited<ReturnType<typeof loadDashboard>>;

export function Dashboard({ data, calendar, stylists, services, tz, name }: { data: Data; calendar: CalendarData; stylists: Stylist[]; services: Service[]; tz: string; name: string }) {
  const router = useRouter(), { run, busy } = useAction();
  const [open, setOpen] = useState<Appointment | null>(null), [adding, setAdding] = useState(false);
  useLivePlanning(() => router.refresh());
  const label = (a: Appointment) => {
    const d = toLocal(a.starts_at, tz).day;
    return d === data.day ? "Aujourd'hui" : d === addDays(data.day, 1) ? "Demain" : formatDate(a.starts_at, tz, { weekday: "short", day: "numeric", month: "short" });
  };
  const kpis: [string, string, string][] = [
    ["Rendez-vous aujourd'hui", String(data.today.n), `${euros(data.today.cents)} prévus`],
    ["Cette semaine", String(data.week.n), `${euros(data.week.cents)} prévus`],
    ["Chiffre d'affaires du mois", euros(data.month.cents), `Estimé sur ${plural(data.month.n, "rendez-vous", "rendez-vous")}`],
    ["Nouveaux clients ce mois-ci", String(data.newClients), "Première fiche créée"],
    ["Remplissage de la semaine", `${data.fill} %`, `${data.fillNext} % la semaine prochaine`],
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-ash">{formatDay(data.day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1 className="text-[clamp(1.9rem,3.5vw,2.6rem)] leading-tight">Bonjour{name && ` ${name}`}</h1></div>
        <Button onClick={() => setAdding(true)}>Ajouter un rendez-vous</Button>
      </div>

      <dl className="grid grid-cols-2 gap-px bg-line outline outline-line lg:grid-cols-5">
        {kpis.map(([k, v, sub], i) => (
          <div key={k} className={cx("flex flex-col p-4 sm:p-5", i === 0 ? "max-lg:col-span-2 bg-black text-white" : "bg-white")}>
            <dt className={cx("text-sm", i === 0 ? "text-white/75" : "text-ash")}>{k}</dt>
            <dd className="mt-auto pt-3 font-display text-4xl leading-none tabular-nums xl:text-5xl">{v}</dd>
            <dd className={cx("mt-2 text-sm", i === 0 ? "text-white/75" : "text-ash")}>{sub}</dd>
          </div>
        ))}
      </dl>

      <DayStrip data={calendar} day={data.day} stylists={stylists.filter((s) => s.active)} tz={tz} onOpen={setOpen} />

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[1.4fr_1fr]">
        <section className="bg-white">
          <h2 className="px-5 pt-5 pb-3 text-2xl">Prochains rendez-vous</h2>
          {data.upcoming.length === 0 && <p className="px-5 pb-6 text-ash">Aucun rendez-vous à venir. Les réservations en ligne s'afficheront ici.</p>}
          <ul className="divide-y divide-line">
            {data.upcoming.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setOpen(a)} className="grid w-full grid-cols-[5.5rem_1fr_auto] items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-sandlight">
                  <span><span className="block font-display text-2xl leading-none tabular-nums">{formatTime(a.starts_at, tz)}</span><span className="text-sm text-ash">{label(a)}</span></span>
                  <span className="min-w-0"><span className="block truncate font-medium">{a.first_name} {a.last_name}</span><span className="block truncate text-sm text-ash">{a.service_name} avec {a.stylist_name.split(" ")[0]}</span></span>
                  <StatusBadge status={a.status} />
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t border-line p-5"><Link href="/admin/calendrier" className="underline underline-offset-4">Ouvrir le calendrier</Link></p>
        </section>

        <section className="bg-white">
          <h2 className="px-5 pt-5 pb-3 text-2xl">À confirmer</h2>
          {data.pending.length === 0 && <p className="px-5 pb-6 text-ash">Rien en attente. Toutes les demandes ont une réponse.</p>}
          <ul className="divide-y divide-line">
            {data.pending.slice(0, 6).map((a) => (
              <li key={a.id} className="px-5 py-4">
                <button type="button" onClick={() => setOpen(a)} className="block text-left"><span className="font-medium underline-offset-4 hover:underline">{a.first_name} {a.last_name}</span>
                  <span className="block text-sm text-ash">{label(a)} à {formatTime(a.starts_at, tz)}, {a.service_name}</span></button>
                <div className="mt-3 flex gap-2">
                  <Button small disabled={busy} onClick={() => run(() => api(`/api/admin/appointments/${a.id}`, "PATCH", { status: "confirmed" }), "Rendez-vous confirmé, le client est prévenu")}>Confirmer</Button>
                  <Button small variant="quiet" onClick={() => setOpen(a)}>Voir</Button>
                </div>
              </li>
            ))}
          </ul>
          {data.pending.length > 6 && <p className="border-t border-line px-5 py-4 text-sm text-ash">Et {data.pending.length - 6} autres dans le calendrier.</p>}
        </section>
      </div>
      {open && <AppointmentSheet key={open.id} appointment={open} stylists={stylists} services={services} tz={tz} onClose={() => setOpen(null)} onDone={() => { setOpen(null); router.refresh(); }} />}
      {adding && <NewSheet stylists={stylists} services={services} tz={tz} onClose={() => setAdding(false)} onDone={() => { setAdding(false); router.refresh(); }} />}
    </>
  );
}

/** La journée de l'équipe en un coup d'œil : occupé, libre, bloqué. */
function DayStrip({ data, day, stylists, tz, onOpen }: { data: CalendarData; day: string; stylists: Stylist[]; tz: string; onOpen: (a: Appointment) => void }) {
  const all = stylists.flatMap((s) => data.hours[s.id]?.[day] ?? []);
  if (!all.length) return <section className="mt-8 bg-white p-5"><h2 className="text-2xl">Aujourd'hui</h2><p className="mt-2 text-ash">Le salon est fermé aujourd'hui.</p></section>;
  const local = (d: string) => toLocal(d, tz).minutes;
  const appts = data.appointments.filter((a) => a.status !== "cancelled");
  const from = Math.floor(Math.min(...all.map((w) => w[0]), ...appts.map((a) => local(a.starts_at))) / 60) * 60, to = Math.ceil(Math.max(...all.map((w) => w[1]), ...appts.map((a) => local(a.ends_at))) / 60) * 60;
  const pos = (a: number, b: number) => ({ left: `${((a - from) / (to - from)) * 100}%`, width: `${((b - a) / (to - from)) * 100}%` });
  const ticks = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  return (
    <section className="mt-8 bg-white p-5">
      <h2 className="text-2xl">Le planning du jour</h2>
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[46rem]">
          <div className="relative ml-24 h-6 text-sm text-ash">{ticks.map((t) => <span key={t} className="absolute tabular-nums" style={{ left: pos(t, t).left }}>{+toHHMM(t).slice(0, 2)}h</span>)}</div>
          {stylists.map((s) => {
            const windows = data.hours[s.id]?.[day] ?? [];
            return (
              <div key={s.id} className="flex items-center border-t border-line py-2">
                <span className="flex w-24 shrink-0 items-center gap-2 pr-2 text-sm font-medium"><Photo src={s.photo_url} alt="" sizes="32px" className="size-8 shrink-0" /><span className="truncate">{s.name.split(" ")[0]}</span></span>
                <div className="hatch relative h-14 flex-1 bg-mist">
                  {windows.map(([a, b]) => <span key={a} className="absolute inset-y-0 bg-white outline outline-line" style={pos(a, b)} />)}
                  {data.blocks.filter((b) => b.stylist_id === s.id).map((b) => <span key={b.id} title={b.reason || "Bloqué"} className="hatch-dark absolute inset-y-1" style={pos(Math.max(from, local(b.starts_at)), Math.min(to, toLocal(b.ends_at, tz).day > day ? to : local(b.ends_at)))} />)}
                  {appts.filter((a) => a.stylist_id === s.id).map((a) => (
                    <button key={a.id} type="button" onClick={() => onOpen(a)} title={`${formatTime(a.starts_at, tz)} ${a.first_name} ${a.last_name}, ${a.service_name} (${STATUS[a.status]})`}
                      className={cx("absolute inset-y-1 overflow-hidden px-1.5 text-left text-xs leading-tight hover:brightness-95", STATUS_STYLE[a.status])} style={pos(local(a.starts_at), local(a.ends_at))}>
                      <span className="block truncate font-medium">{a.first_name}</span><span className="block truncate">{duration(Math.round((+new Date(a.ends_at) - +new Date(a.starts_at)) / 60000))}</span>
                    </button>
                  ))}
                  {!windows.length && <span className="absolute inset-0 grid place-items-center text-sm text-ash">{data.timeOff[s.id]?.[day] ?? "Repos"}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
