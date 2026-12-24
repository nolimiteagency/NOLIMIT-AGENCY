"use client";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, Checkbox, ConfirmButton, Input, Photo, Sheet, Switch, Textarea } from "@/components/ui";
import { cx } from "@/lib/cx";
import { duration, euros } from "@/lib/format";
import type { Service, Stylist } from "@/lib/types";
import { PageTitle, PhotoInput, useAction } from "./common";

export function Services({ services, stylists }: { services: Service[]; stylists: Stylist[] }) {
  const [edit, setEdit] = useState<Service | "new" | null>(null), { run } = useAction();
  return (
    <>
      <PageTitle title="Prestations"><Button onClick={() => setEdit("new")}>Ajouter une prestation</Button></PageTitle>
      {!services.length && <p className="bg-white p-6">Aucune prestation. Ajoutez la première pour ouvrir la réservation en ligne.</p>}
      <ul className="divide-y divide-line bg-white">
        {services.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:flex-nowrap">
            <Photo src={s.photo_url} alt="" sizes="80px" className={cx("size-20 shrink-0", !s.active && "opacity-40")} />
            <div className={cx("min-w-0 flex-1", !s.active && "opacity-60")}>
              <p className="font-display text-xl">{s.name}</p>
              <p className="line-clamp-2 text-ash">{s.description}</p>
              {!s.stylist_ids.length && <p className="text-bad">Aucun coiffeur ne la propose : elle n'apparaît pas sur le site.</p>}
            </div>
            <p className="w-24 text-right max-sm:flex max-sm:w-full max-sm:items-baseline max-sm:gap-3 max-sm:text-left"><span className="block font-display text-xl">{euros(s.price_cents)}</span><span className="text-ash">{duration(s.duration_min)}</span></p>
            <div className="flex items-center gap-5 max-sm:w-full max-sm:justify-between">
              <Switch label={s.active ? "En ligne" : "Masquée"} checked={s.active} onChange={(active) => run(() => api(`/api/admin/services/${s.id}`, "PATCH", { active }), active ? "Prestation en ligne" : "Prestation masquée du site")} />
              <Button small variant="quiet" aria-label={`Modifier ${s.name}`} onClick={() => setEdit(s)}>Modifier</Button>
            </div>
          </li>
        ))}
      </ul>
      {edit && <ServiceSheet service={edit === "new" ? null : edit} stylists={stylists} onClose={() => setEdit(null)} />}
    </>
  );
}

function ServiceSheet({ service, stylists, onClose }: { service: Service | null; stylists: Stylist[]; onClose: () => void }) {
  const { run, busy, fields } = useAction();
  const [f, setF] = useState({ name: service?.name ?? "", description: service?.description ?? "", price: service ? String(service.price_cents / 100).replace(".", ",") : "", minutes: String(service?.duration_min ?? 45), photo_url: service?.photo_url ?? null, active: service?.active ?? true, stylist_ids: service?.stylist_ids ?? stylists.map((s) => s.id) });
  const save = async () => {
    const price = f.price.trim() ? Number(f.price.replace(",", ".").replace(/[\s€]/g, "")) : NaN;
    const body = { name: f.name, description: f.description, price_cents: Number.isNaN(price) ? null : Math.round(price * 100), duration_min: f.minutes ? Number(f.minutes) : null, photo_url: f.photo_url, active: f.active, stylist_ids: f.stylist_ids };
    if (await run(() => service ? api(`/api/admin/services/${service.id}`, "PUT", body) : api("/api/admin/services", "POST", body), service ? "Prestation enregistrée" : "Prestation ajoutée")) onClose();
  };
  return (
    <Sheet title={service ? "Modifier la prestation" : "Nouvelle prestation"} onClose={onClose} footer={
      <><Button className="flex-1" busy={busy} onClick={save}>Enregistrer</Button>
        {service && <ConfirmButton busy={busy} confirm="Supprimer pour de bon" onConfirm={async () => { if (await run(() => api(`/api/admin/services/${service.id}`, "DELETE"), "Prestation supprimée")) onClose(); }}>Supprimer</ConfirmButton>}</>
    }>
      <div className="grid grid-cols-2 gap-4">
        <Input label="Nom" wrap="col-span-2" maxLength={80} value={f.name} error={fields.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Prix (€)" inputMode="decimal" value={f.price} error={fields.price_cents} onChange={(e) => setF({ ...f, price: e.target.value })} />
        <Input label="Durée (minutes)" type="number" min={5} max={600} step={5} value={f.minutes} error={fields.duration_min} onChange={(e) => setF({ ...f, minutes: e.target.value })} />
        <Textarea label="Description" wrap="col-span-2" maxLength={400} value={f.description} error={fields.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="col-span-2"><PhotoInput label="Photo" value={f.photo_url} onChange={(photo_url) => setF((x) => ({ ...x, photo_url }))} /></div>
        <fieldset className="col-span-2"><legend className="mb-1 text-sm font-medium">Coiffeurs qui la proposent</legend>
          {stylists.map((s) => <Checkbox key={s.id} label={s.name} checked={f.stylist_ids.includes(s.id)} onChange={(e) => setF({ ...f, stylist_ids: e.target.checked ? [...f.stylist_ids, s.id] : f.stylist_ids.filter((x) => x !== s.id) })} />)}
        </fieldset>
        <div className="col-span-2"><Switch label="Visible et réservable sur le site" checked={f.active} onChange={(active) => setF({ ...f, active })} /></div>
      </div>
      {service && <p className="mt-4 text-sm text-ash">Les rendez-vous déjà pris gardent leur prix et leur durée.</p>}
    </Sheet>
  );
}
