"use client";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, ConfirmButton, Input, Photo, Select, Textarea } from "@/components/ui";
import type { Photo as P, Review } from "@/lib/types";
import { PageTitle, PhotoInput, useAction } from "./common";

export function Showcase({ photos, reviews }: { photos: P[]; reviews: Review[] }) {
  const { run, busy, fields } = useAction();
  const [photo, setPhoto] = useState<{ url: string | null; alt: string }>({ url: null, alt: "" }), [r, setR] = useState({ author: "", body: "", rating: 5 });
  return (
    <>
      <PageTitle title="Photos et avis" />
      <section className="bg-white p-5">
        <h2 className="text-2xl">Galerie</h2>
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {photos.map((p) => <li key={p.id}><Photo src={p.url} alt={p.alt} sizes="240px" className="aspect-square" /><p className="mt-2 truncate text-sm" title={p.alt}>{p.alt || "Sans description"}</p>
            <ConfirmButton small confirm="Oui, retirer" className="mt-2 w-full" onConfirm={() => run(() => api(`/api/admin/photos/${p.id}`, "DELETE"), "Photo retirée")}>Retirer</ConfirmButton></li>)}
        </ul>
        <div className="mt-6 grid items-end gap-4 border-t border-line pt-5 md:grid-cols-[auto_1fr_auto]">
          <PhotoInput label="Nouvelle photo" value={photo.url} onChange={(url) => setPhoto((x) => ({ ...x, url }))} />
          <Input label="Description" hint="Lue par les moteurs de recherche et les lecteurs d'écran." maxLength={160} value={photo.alt} onChange={(e) => setPhoto({ ...photo, alt: e.target.value })} />
          <Button disabled={!photo.url} busy={busy} onClick={async () => { if (await run(() => api("/api/admin/photos", "POST", photo), "Photo publiée")) setPhoto({ url: null, alt: "" }); }}>Publier la photo</Button>
        </div>
      </section>
      <section className="mt-6 bg-white p-5">
        <h2 className="text-2xl">Avis clients</h2>
        <p className="mt-1 text-ash">Ne publiez que de vrais avis, avec l'accord de leur auteur.</p>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {reviews.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0 flex-1 basis-72"><p>{x.body}</p><p className="mt-1 text-sm text-ash">{x.author}, {x.rating}/5</p></div>
            <ConfirmButton small confirm="Oui, retirer" onConfirm={() => run(() => api(`/api/admin/reviews/${x.id}`, "DELETE"), "Avis retiré")}>Retirer</ConfirmButton></li>)}
        </ul>
        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_8rem]">
          <Input label="Auteur" maxLength={60} value={r.author} error={fields.author} onChange={(e) => setR({ ...r, author: e.target.value })} />
          <Select label="Note" value={r.rating} onChange={(e) => setR({ ...r, rating: +e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}/5</option>)}</Select>
          <Textarea label="Avis" wrap="md:col-span-2" maxLength={500} value={r.body} error={fields.body} onChange={(e) => setR({ ...r, body: e.target.value })} />
          <Button className="justify-self-start" busy={busy} disabled={!r.author.trim() || !r.body.trim()} onClick={async () => { if (await run(() => api("/api/admin/reviews", "POST", r), "Avis publié")) setR({ author: "", body: "", rating: 5 }); }}>Publier l'avis</Button>
        </div>
      </section>
    </>
  );
}
