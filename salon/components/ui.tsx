"use client";
import Image from "next/image";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { STATUS, type Status } from "@/lib/format";


const VARIANT = {
  primary: "bg-black text-white hover:bg-coal disabled:bg-ash",
  sand: "bg-sand text-black hover:bg-white",
  outline: "border border-black bg-transparent hover:bg-black hover:text-white",
  quiet: "border border-line bg-white text-black hover:border-black",
  danger: "border border-bad bg-white text-bad hover:bg-bad hover:text-white",
};
const button = (variant: keyof typeof VARIANT, small?: boolean) =>
  cx("inline-flex items-center justify-center gap-2 text-center font-medium transition-colors duration-200 disabled:opacity-60",
    small ? "min-h-10 px-4 text-sm" : "min-h-12 px-6 text-base", VARIANT[variant]);

export function Button({ variant = "primary", small, busy, className, children, ...p }: ComponentProps<"button"> & { variant?: keyof typeof VARIANT; small?: boolean; busy?: boolean }) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy || undefined} className={cx(button(variant, small), className)}>
      {busy ? "Un instant…" : children}
    </button>
  );
}
export function ButtonLink({ variant = "primary", small, className, ...p }: ComponentProps<typeof Link> & { variant?: keyof typeof VARIANT; small?: boolean }) {
  return <Link {...p} className={cx(button(variant, small), className)} />;
}

export function Cut({ children }: { children: string }) {
  return <span className="cut"><span>{children}</span><span aria-hidden>{children}</span></span>;
}

export function Photo({ src, alt, className, sizes = "100vw", priority, position }: { src: string | null; alt: string; className?: string; sizes?: string; priority?: boolean; position?: string }) {
  const [broken, setBroken] = useState<string | null>(null); // image introuvable : on garde l'aplat de couleur
  // L'échec peut précéder l'hydratation : on revérifie au montage.
  const check = (el: HTMLImageElement | null) => { if (el?.complete && !el.naturalWidth && el.currentSrc) setBroken(src); };
  return (
    <div className={cx("relative overflow-hidden bg-sand", className)}>
      {src && src !== broken && (src.startsWith("/photos/") && !src.endsWith(".svg")
        ? <Image src={src} alt={alt} fill sizes={sizes} preload={priority} ref={check} onError={() => setBroken(src)} className="object-cover" style={{ objectPosition: position }} />
        // Les images importées sont déjà redimensionnées par l'API ; les SVG n'en ont pas besoin.
        : <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} ref={check} onError={() => setBroken(src)} className="absolute inset-0 size-full object-cover" style={{ objectPosition: position }} />)}
    </div>
  );
}

const control = "w-full min-h-12 border border-line bg-white px-3.5 text-black placeholder:text-ash/70 transition-colors hover:border-ash focus:border-black focus:outline-2 focus:outline-offset-0 focus:outline-black aria-invalid:border-bad";

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-d` : undefined })}
      {(error || hint) && <p id={`${id}-d`} className={cx("mt-1.5 text-sm", error ? "text-bad" : "text-ash")}>{error ?? hint}</p>}
    </div>
  );
}
type Extra = { label: string; error?: string; hint?: string; wrap?: string };
export const Input = ({ label, error, hint, wrap, className, ...p }: Extra & ComponentProps<"input">) => (
  <Field {...{ label, error, hint }} className={wrap}>{(a) => <input {...p} {...a} className={cx(control, className)} />}</Field>
);
export const Textarea = ({ label, error, hint, wrap, className, ...p }: Extra & ComponentProps<"textarea">) => (
  <Field {...{ label, error, hint }} className={wrap}>{(a) => <textarea rows={3} {...p} {...a} className={cx(control, "py-3", className)} />}</Field>
);
export const Select = ({ label, error, hint, wrap, className, children, ...p }: Extra & ComponentProps<"select">) => (
  <Field {...{ label, error, hint }} className={wrap}>{(a) => <select {...p} {...a} className={cx(control, className)}>{children}</select>}</Field>
);

export function Switch({ checked, onChange, label, hideLabel }: { checked: boolean; onChange: (v: boolean) => void; label: string; hideLabel?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={hideLabel ? label : undefined} onClick={() => onChange(!checked)} className="inline-flex min-h-10 items-center gap-3 text-left">
      <span className={cx("relative h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-black" : "bg-ash/40")}>
        <span className={cx("absolute top-1 left-1 size-4 rounded-full bg-white transition-transform", checked && "translate-x-5")} />
      </span>
      {!hideLabel && <span>{label}</span>}
    </button>
  );
}
export function Checkbox({ label, ...p }: { label: ReactNode } & ComponentProps<"input">) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3">
      <input type="checkbox" {...p} className="size-5 shrink-0 accent-black" /><span>{label}</span>
    </label>
  );
}

export const STATUS_STYLE: Record<Status, string> = {
  confirmed: "bg-okbg text-ok",
  pending: "bg-waitbg text-wait",
  completed: "bg-line text-coal",
  cancelled: "bg-white text-bad outline-1 -outline-offset-1 outline-dashed outline-bad",
  no_show: "bg-badbg text-bad",
};
export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={cx("inline-block px-2 py-0.5 text-sm font-medium whitespace-nowrap", STATUS_STYLE[status])}>{STATUS[status]}</span>
);

/** Panneau latéral, plein écran sur mobile */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, []);
  return (
    <dialog ref={ref} className="sheet bg-white" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="text-2xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="-mr-2 grid size-11 place-items-center hover:bg-mist"><X size={22} /></button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && <footer className="flex flex-wrap gap-3 border-t border-line px-5 py-4">{footer}</footer>}
      </div>
    </dialog>
  );
}

type Toast = { id: number; text: string; bad?: boolean };
const ToastContext = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function Toaster({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const pop = useRef<HTMLDivElement>(null);
  const push = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, text, bad }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), bad ? 7000 : 4000);
  }, []);
  // La couche popover passe au-dessus des panneaux modaux.
  useEffect(() => {
    const el = pop.current!;
    if (el.matches(":popover-open")) el.hidePopover();
    if (list.length) el.showPopover();
  }, [list]);
  return (
    <ToastContext value={push}>
      {children}
      <div ref={pop} popover="manual" role="status" aria-live="polite" className="fixed inset-x-4 top-auto bottom-24 m-0 mx-auto w-auto max-w-md space-y-2 bg-transparent md:bottom-6">
        {list.map((t) => (
          <p key={t.id} className={cx("appear flex items-start gap-3 px-4 py-3 text-white", t.bad ? "bg-bad" : "bg-black")}>
            {t.bad ? <X size={20} className="mt-0.5 shrink-0" /> : <Check size={20} className="mt-0.5 shrink-0" />}{t.text}
          </p>
        ))}
      </div>
    </ToastContext>
  );
}

/** Action irréversible : le premier appui demande confirmation au même endroit. */
export function ConfirmButton({ children, confirm, onConfirm, small, busy, className }: { children: ReactNode; confirm: string; onConfirm: () => void; small?: boolean; busy?: boolean; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button variant="danger" small={small} busy={busy} className={cx(armed && "bg-bad text-white", className)}
      onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>
      {armed ? confirm : children}
    </Button>
  );
}
