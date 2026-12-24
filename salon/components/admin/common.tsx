"use client";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { api, ApiError } from "@/components/client";
import { Button, Photo, useToast } from "@/components/ui";

export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><h1 className="text-[clamp(1.9rem,3.5vw,2.6rem)] leading-tight">{title}</h1>{children && <div className="flex flex-wrap gap-2">{children}</div>}</div>
);

/** Exécute une écriture, affiche le résultat, puis recharge les données de la page. */
export function useAction() {
  const toast = useToast(), router = useRouter();
  const [busy, setBusy] = useState(false), [fields, setFields] = useState<Record<string, string>>({});
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(true); setFields({});
    try {
      const r = await fn();
      if (ok) toast(ok);
      router.refresh();
      return r ?? ({} as T);
    } catch (e) {
      setFields((e as ApiError).fields ?? {});
      toast((e as Error).message, true);
    } finally { setBusy(false); }
  }, [toast, router]);
  return { run, busy, fields };
}

/** Réduit la photo dans le navigateur avant l'envoi : une photo de téléphone passe de 8 Mo à quelques centaines de Ko. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b ?? file), "image/webp", 0.88));
  } catch { return file; }
}

export function PhotoInput({ label, value, onChange, contain }: { label: string; value: string | null; onChange: (url: string | null) => void; contain?: boolean }) {
  const input = useRef<HTMLInputElement>(null), toast = useToast(), [busy, setBusy] = useState(false);
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="flex items-center gap-4">
        {value ? (contain ? <span className="grid h-20 min-w-20 place-items-center bg-coal p-3"><img src={value} alt="" className="max-h-14 max-w-40" /></span> : <Photo src={value} alt="" sizes="96px" className="size-24 shrink-0" />)
          : <span className="grid size-24 shrink-0 place-items-center bg-mist text-ash"><ImagePlus /></span>}
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" small busy={busy} onClick={() => input.current?.click()}>{value ? "Remplacer" : "Importer une photo"}</Button>
          {value && <Button variant="quiet" small onClick={() => onChange(null)}>Retirer</Button>}
        </div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic" aria-label={label} className="sr-only" tabIndex={-1} onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        setBusy(true);
        try { onChange((await api<{ url: string }>("/api/admin/media", "POST", await shrink(f))).url); } catch (x) { toast((x as Error).message, true); }
        setBusy(false);
      }} />
    </div>
  );
}
