"use client";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, Input, Photo, Sheet, Switch, Textarea } from "@/components/ui";
import { cx } from "@/lib/cx";
import type { Stylist } from "@/lib/types";
import { PageTitle, PhotoInput, useAction } from "./common";

export function Team({ stylists }: { stylists: Stylist[] }) {
  const [edit, setEdit] = useState<Stylist | "new" | null>(null);
  return (
    <>
      <PageTitle title="Équipe"><Button onClick={() => setEdit("new")}>Ajouter un coiffeur</Button></PageTitle>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {stylists.map((s) => (
          <li key={s.id} className={cx("flex gap-4 bg-white p-4", !s.active && "opacity-60")}>
            <Photo src={s.photo_url} alt="" sizes="112px" className="h-32 w-24 shrink-0" />
            <div className="flex min-w-0 flex-col"><h2 className="text-xl leading-tight">{s.name}</h2><p className="mt-1 text-ash">{s.active ? s.role : "Ne prend plus de rendez-vous"}</p>
              <Button small variant="quiet" className="mt-auto self-start" aria-label={`Modifier ${s.name}`} onClick={() => setEdit(s)}>Modifier</Button></div>
          </li>
        ))}
      </ul>
      {edit && <StylistSheet stylist={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function StylistSheet({ stylist: s, onClose }: { stylist: Stylist | null; onClose: () => void }) {
  const { run, busy, fields } = useAction();
  const [f, setF] = useState({ name: s?.name ?? "", role: s?.role ?? "", bio: s?.bio ?? "", photo_url: s?.photo_url ?? null, active: s?.active ?? true });
  const save = async () => { if (await run(() => s ? api(`/api/admin/stylists/${s.id}`, "PUT", f) : api("/api/admin/stylists", "POST", f), s ? "Fiche enregistrée" : "Coiffeur ajouté. Définissez ses horaires dans « Mes disponibilités ».")) onClose(); };
  return (
    <Sheet title={s ? s.name : "Nouveau coiffeur"} onClose={onClose} footer={<Button className="flex-1" busy={busy} onClick={save}>Enregistrer</Button>}>
      <div className="space-y-4">
        <Input label="Nom" maxLength={80} value={f.name} error={fields.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Spécialité" maxLength={80} value={f.role} error={fields.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
        <Textarea label="Présentation" maxLength={300} value={f.bio} error={fields.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
        <PhotoInput label="Portrait" value={f.photo_url} onChange={(photo_url) => setF((x) => ({ ...x, photo_url }))} />
        <Switch label="Prend des rendez-vous" checked={f.active} onChange={(active) => setF({ ...f, active })} />
        {s && !f.active && <p className="bg-waitbg p-4 text-wait">Il disparaît du site et du calendrier. Pensez à réattribuer d'abord ses rendez-vous à venir.</p>}
      </div>
    </Sheet>
  );
}
