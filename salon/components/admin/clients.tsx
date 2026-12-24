"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/components/client";
import { Button, Sheet } from "@/components/ui";
import { euros, formatDate, plural } from "@/lib/format";
import type { ClientRow } from "@/lib/types";
import { ClientFields, EMPTY_CLIENT } from "./client-fields";
import { PageTitle, useAction } from "./common";

const SORTS = { nom: "Nom", recent: "Dernière visite", fidele: "Nombre de visites", ancien: "Pas revus depuis longtemps" };
const ts = (d: string | null) => (d ? +new Date(d) : 0);

export function Clients({ clients, total, search, tz }: { clients: ClientRow[]; total: number; search: string; tz: string }) {
  const router = useRouter(), [q, setQ] = useState(search), [sort, setSort] = useState<keyof typeof SORTS>("nom"), [adding, setAdding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (q.trim() === search) return;
    timer.current = setTimeout(() => router.replace(`/admin/clients${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`), 250);
    return () => clearTimeout(timer.current);
  }, [q, search, router]);
  const list = useMemo(() => {
    if (sort === "nom") return clients;
    if (sort === "ancien") return clients.filter((c) => c.last_visit && !c.next_visit).sort((a, b) => ts(a.last_visit) - ts(b.last_visit));
    return [...clients].sort((a, b) => sort === "recent" ? ts(b.last_visit) - ts(a.last_visit) : b.visits - a.visits);
  }, [clients, sort]);
  const day = (d: string | null) => d ? formatDate(d, tz, { day: "numeric", month: "short", year: "numeric" }) : "–";
  return (
    <>
      <PageTitle title="Clients"><Button onClick={() => setAdding(true)}>Ajouter un client</Button></PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Rechercher un client" placeholder="Nom, téléphone ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} className="min-h-12 min-w-0 flex-1 basis-64 border border-line bg-white px-4" />
        <select aria-label="Trier" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className="min-h-12 border border-line bg-white px-3 max-sm:w-full">{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <p className="text-ash">{plural(list.length, "client")}{list.length !== total && ` sur ${total}`}</p>
      </div>
      {!list.length ? <p className="bg-white p-6">{search ? `Aucun client ne correspond à « ${search} ».` : "Vos clients apparaîtront ici dès leur première réservation."}</p> : (
        <div className="bg-white">
          <div aria-hidden className="hidden grid-cols-[1.4fr_1.5fr_5rem_8rem_8rem] gap-4 border-b border-line px-5 py-3 text-sm text-ash lg:grid"><span>Client</span><span>Contact</span><span className="text-right">Visites</span><span className="text-right">Dernière visite</span><span className="text-right">Total</span></div>
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/clients/${c.id}`} onClick={() => clearTimeout(timer.current) /* sinon la recherche en attente annule l'ouverture */} className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-5 py-3 transition-colors hover:bg-sandlight lg:grid-cols-[1.4fr_1.5fr_5rem_8rem_8rem]">
                  <span className="min-w-0 truncate font-medium">{c.last_name} {c.first_name}</span>
                  <span className="min-w-0 text-sm text-ash max-lg:row-start-2"><span className="block tabular-nums">{c.phone}</span><span className="block truncate max-lg:hidden">{c.email}</span></span>
                  <span className="text-right tabular-nums">{c.visits}<span className="lg:hidden"> {c.visits > 1 ? "visites" : "visite"}</span></span>
                  <span className="text-right text-ash tabular-nums max-lg:row-start-2 max-lg:text-sm">{day(c.last_visit)}</span>
                  <span className="text-right tabular-nums max-lg:hidden">{euros(c.spent_cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {adding && <AddClient onClose={() => setAdding(false)} />}
    </>
  );
}

function AddClient({ onClose }: { onClose: () => void }) {
  const { run, busy, fields } = useAction(), [f, setF] = useState(EMPTY_CLIENT);
  return (
    <Sheet title="Nouveau client" onClose={onClose} footer={<Button className="flex-1" busy={busy} onClick={async () => { if (await run(() => api("/api/admin/clients", "POST", f), "Client ajouté")) onClose(); }}>Ajouter le client</Button>}>
      <ClientFields value={f} onChange={setF} errors={fields} />
    </Sheet>
  );
}
