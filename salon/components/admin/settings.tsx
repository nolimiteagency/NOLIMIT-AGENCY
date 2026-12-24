"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api } from "@/components/client";
import { Button, Input, Select, Switch, Textarea, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { WEEKDAYS } from "@/lib/format";
import type { OpeningHour, Salon } from "@/lib/types";
import { PageTitle, PhotoInput, useAction } from "./common";

type Form = Omit<Salon, "id" | "timezone"> & { hours: OpeningHour[] };
const KEYS = ["name", "logo_url", "hero_url", "about_url", "tagline", "about", "address", "postal_code", "city", "phone", "email", "instagram", "buffer_min", "lead_min", "max_days", "slot_step", "cancel_hours", "cancel_policy", "reminder_hours", "auto_confirm", "hours"] as const;
const hoursText = (h: number) => h === 0 ? "À tout moment" : h % 24 === 0 ? (h === 24 ? "24 heures avant" : `${h / 24} jours avant`) : h === 1 ? "1 heure avant" : `${h} heures avant`;
const leadText = (m: number) => m === 0 ? "Aucun délai" : m < 60 ? `${m} minutes` : m < 1440 ? `${m / 60} heure${m > 60 ? "s" : ""}` : `${m / 1440} jour${m > 1440 ? "s" : ""}`;

const Section = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => (
  <section className="grid gap-x-10 gap-y-4 bg-white p-5 lg:grid-cols-[14rem_1fr] lg:p-7"><div><h2 className="text-2xl">{title}</h2>{text && <p className="mt-2 text-ash">{text}</p>}</div><div className="grid max-w-2xl gap-4 sm:grid-cols-2">{children}</div></section>
);

export function SettingsForm({ initial }: { initial: Form }) {
  const pick = (x: Form) => Object.fromEntries(KEYS.map((k) => [k, x[k]])) as Form;
  const [f, setF] = useState<Form>(() => pick(initial)), [saved, setSaved] = useState(() => JSON.stringify(pick(initial)));
  const { run, busy, fields } = useAction(), dirty = JSON.stringify(f) !== saved;
  const text = (k: "name" | "tagline" | "about" | "address" | "postal_code" | "city" | "phone" | "email" | "instagram" | "cancel_policy") => ({ value: f[k], error: fields[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const pickNumber = (k: "buffer_min" | "lead_min" | "max_days" | "slot_step" | "cancel_hours" | "reminder_hours", label: string, options: number[], show: (n: number) => string, hint?: string) => (
    <Select label={label} hint={hint} value={f[k]} onChange={(e) => setF({ ...f, [k]: +e.target.value })}>{[...new Set([...options, f[k]])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{show(n)}</option>)}</Select>
  );
  const hour = (i: number, p: Partial<OpeningHour>) => setF({ ...f, hours: f.hours.map((h, j) => (j === i ? { ...h, ...p } : h)) });
  return (
    <>
      <PageTitle title="Paramètres" />
      <div className="space-y-5">
        <Section title="Le salon">
          <Input label="Nom du salon" maxLength={60} {...text("name")} />
          <Input label="Instagram" maxLength={60} placeholder="nom_du_compte" {...text("instagram")} />
          <div className="sm:col-span-2"><PhotoInput label="Logo" contain value={f.logo_url} onChange={(logo_url) => setF((x) => ({ ...x, logo_url }))} /><p className="mt-2 text-sm text-ash">PNG transparent conseillé. Sans logo, le nom du salon s'affiche en toutes lettres.</p></div>
          <div><PhotoInput label="Grande photo d'accueil" value={f.hero_url} onChange={(hero_url) => setF((x) => ({ ...x, hero_url }))} /><p className="mt-2 text-sm text-ash">En largeur, sujet plutôt à droite. Sans photo, une illustration s'affiche.</p></div>
          <div><PhotoInput label="Photo de présentation" value={f.about_url} onChange={(about_url) => setF((x) => ({ ...x, about_url }))} /><p className="mt-2 text-sm text-ash">En hauteur, par exemple l'intérieur du salon.</p></div>
          <Input label="Phrase d'accueil" wrap="sm:col-span-2" maxLength={160} {...text("tagline")} />
          <Textarea label="Présentation" wrap="sm:col-span-2" rows={5} maxLength={1200} {...text("about")} />
        </Section>
        <Section title="Adresse et contact">
          <Input label="Adresse" wrap="sm:col-span-2" {...text("address")} /><Input label="Code postal" {...text("postal_code")} /><Input label="Ville" {...text("city")} />
          <Input label="Téléphone" type="tel" {...text("phone")} /><Input label="E-mail" type="email" hint="Reçoit les alertes de réservation." {...text("email")} />
        </Section>
        <Section title="Horaires affichés" text="Ce que lisent les visiteurs du site.">
          <div className="sm:col-span-2">
            <ul className="divide-y divide-line border-y border-line">
              {f.hours.map((h, i) => <li key={h.weekday} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2"><span className="w-40"><Switch label={WEEKDAYS[i]} checked={h.is_open} onChange={(is_open) => hour(i, { is_open })} /></span>
                {h.is_open ? <span className="flex items-center gap-2">{(["opens", "closes"] as const).map((k, n) => <span key={k} className="contents">{n > 0 && "à"}<input type="time" step={300} aria-label={`${WEEKDAYS[i]}, ${n ? "fermeture" : "ouverture"}`} value={h[k]} onChange={(e) => e.target.value && hour(i, { [k]: e.target.value })} className="min-h-11 w-[8.2rem] border border-line px-2" /></span>)}</span> : <span className="text-ash">Fermé</span>}
                {fields[`hours.${i}`] && <span className="text-bad">{fields[`hours.${i}`]}</span>}</li>)}
            </ul>
            <p className="mt-3 text-ash">Les créneaux réservables viennent des horaires de chaque coiffeur, à régler dans <Link href="/admin/disponibilites" className="text-black underline">Mes disponibilités</Link>.</p>
          </div>
        </Section>
        <Section title="Réservation en ligne">
          {pickNumber("buffer_min", "Temps minimum entre deux rendez-vous", [0, 5, 10, 15, 20, 30], (n) => n ? `${n} minutes` : "Aucun")}
          {pickNumber("slot_step", "Un créneau proposé toutes les", [5, 10, 15, 20, 30, 60], (n) => `${n} minutes`)}
          {pickNumber("lead_min", "Délai minimum avant un rendez-vous", [0, 30, 60, 120, 240, 720, 1440, 2880], leadText)}
          {pickNumber("max_days", "Réservation possible jusqu'à", [14, 30, 60, 90, 180, 365], (n) => `${n} jours à l'avance`)}
          <div className="sm:col-span-2"><Switch label="Confirmer automatiquement les réservations en ligne" checked={f.auto_confirm} onChange={(auto_confirm) => setF({ ...f, auto_confirm })} /><p className="text-sm text-ash">{f.auto_confirm ? "Le client reçoit sa confirmation aussitôt." : "Chaque demande attend votre accord. Le créneau est gardé en attendant."}</p></div>
        </Section>
        <Section title="Annulation et rappel">
          {pickNumber("cancel_hours", "Modification ou annulation en ligne", [0, 2, 4, 12, 24, 48, 72], (n) => n ? `Jusqu'à ${hoursText(n)}` : hoursText(n))}
          {pickNumber("reminder_hours", "Rappel par e-mail", [2, 12, 24, 48, 72], hoursText)}
          <Textarea label="Conditions d'annulation" wrap="sm:col-span-2" hint="Affichées avant la confirmation et dans les e-mails. Accordez ce texte avec le délai choisi." maxLength={600} {...text("cancel_policy")} />
        </Section>
        <div className={cx("p-5", dirty ? "sticky bottom-16 z-10 bg-sandlight md:bottom-0" : "bg-white")}>
          <Button busy={busy} disabled={!dirty} onClick={async () => { if (await run(() => api("/api/admin/settings", "PUT", f), "Paramètres enregistrés")) setSaved(JSON.stringify(f)); }}>Enregistrer les paramètres</Button>
        </div>
        <Password />
      </div>
    </>
  );
}

function Password() {
  const { run, busy, fields } = useAction(), toast = useToast(), [f, setF] = useState({ current: "", next: "", again: "" });
  return (
    <Section title="Mot de passe" text="Le changement déconnecte vos autres appareils.">
      <form className="contents" onSubmit={async (e) => { e.preventDefault(); if (f.next !== f.again) return toast("Les deux nouveaux mots de passe sont différents.", true); if (await run(() => api("/api/admin/password", "POST", f), "Mot de passe changé")) setF({ current: "", next: "", again: "" }); }}>
        <Input label="Mot de passe actuel" type="password" autoComplete="current-password" required wrap="sm:col-span-2" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" required minLength={12} hint="12 caractères minimum." error={fields.next} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        <Input label="Répéter le nouveau" type="password" autoComplete="new-password" required value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} />
        <Button type="submit" variant="outline" busy={busy} className="sm:justify-self-start">Changer le mot de passe</Button>
      </form>
    </Section>
  );
}
