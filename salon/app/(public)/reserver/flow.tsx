"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "@/components/client";
import { SlotPicker } from "@/components/slot-picker";
import { Button, Input, Photo, Textarea } from "@/components/ui";
import { cx } from "@/lib/cx";
import { duration, euros, formatDate, formatTime } from "@/lib/format";
import type { Salon, Service, Stylist } from "@/lib/types";

const STEPS = ["Prestation", "Coiffeur", "Date et heure", "Coordonnées", "Récapitulatif"];
const EMPTY = { firstName: "", lastName: "", phone: "", email: "", comment: "" };

export function BookingFlow({ services, stylists, salon, today, initial }: {
  services: Service[]; stylists: Stylist[]; today: string; initial: { service: string | null; stylist: string | null; start: string | null };
  salon: Pick<Salon, "timezone" | "max_days" | "cancel_policy" | "auto_confirm" | "phone">;
}) {
  const router = useRouter();
  const known = services.find((s) => s.id === initial.service);
  const preferred = stylists.find((s) => s.id === initial.stylist)?.id ?? null;
  const [serviceId, setServiceId] = useState(known?.id ?? null);
  const [stylistId, setStylistId] = useState<string | null>(preferred); // null : sans préférence
  const [start, setStart] = useState(known ? initial.start : null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const requestId = useRef<string>("");
  const top = useRef<HTMLDivElement>(null);

  const service = services.find((s) => s.id === serviceId);
  const able = stylists.filter((s) => service?.stylist_ids.includes(s.id));
  const stylist = stylists.find((s) => s.id === stylistId);
  // L'étape Coiffeur n'a de sens que s'il y a un choix.
  const afterService = (s: Service, chosen: string | null) => (s.stylist_ids.length < 2 || chosen ? 2 : 1);
  const [step, setStep] = useState(known ? (initial.start ? 3 : afterService(known, preferred)) : 0);

  // Le bouton « retour » du navigateur recule d'une étape au lieu de quitter la réservation.
  const go = useCallback((n: number) => { setStep(n); history.pushState({ etape: n }, ""); }, []);
  useEffect(() => {
    history.replaceState({ ...history.state, etape: step }, "");
    const back = (e: PopStateEvent) => { if (typeof e.state?.etape === "number") { setNotice(""); setStep(e.state.etape); } };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) { scrollTo({ top: 0 }); top.current?.focus({ preventScroll: true }); }
    mounted.current = true;
  }, [step]);

  const pickService = (s: Service) => {
    const keep = stylistId && s.stylist_ids.includes(stylistId) ? stylistId : null;
    setServiceId(s.id); setStylistId(keep); setStart(null); setNotice("");
    go(afterService(s, keep));
  };
  const pickStylist = (id: string | null) => { setStylistId(id); setStart(null); setNotice(""); go(2); };

  const checkDetails = (e: FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!form.firstName.trim()) x.firstName = "Indiquez votre prénom.";
    if (!form.lastName.trim()) x.lastName = "Indiquez votre nom.";
    const digits = form.phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15 || !/^\+?[\d\s().-]+$/.test(form.phone.trim())) x.phone = "Numéro incomplet, par exemple 06 12 34 56 78.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) x.email = "Adresse incomplète, par exemple nom@mail.fr.";
    setErrors(x);
    const first = ["firstName", "lastName", "phone", "email"].find((k) => x[k]);
    if (first) (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>(`[name=${first}]`)?.focus();
    else go(4);
  };

  const confirm = async () => {
    setBusy(true); setNotice("");
    requestId.current ||= crypto.randomUUID();
    try {
      const { token } = await api<{ token: string }>("/api/public/bookings", "POST", { requestId: requestId.current, serviceId, stylistId, start, ...form });
      router.replace(`/rdv/${token}?nouveau=1`);
    } catch (e) {
      const x = e as ApiError;
      setBusy(false); setNotice(x.message);
      if (x.code !== "network") requestId.current = "";
      if (x.code === "slot_taken") { setStart(null); go(2); }
      if (x.code === "invalid") { setErrors(x.fields); go(3); }
    }
  };

  const set = (k: keyof typeof EMPTY) => ({
    name: k, value: form[k], error: errors[k],
    onChange: (e: { target: { value: string } }) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: "" }); },
  });
  const when = start && `${formatDate(start, salon.timezone)} à ${formatTime(start, salon.timezone)}`;
  const done = [service?.name, service && step > 1 ? (stylist?.name ?? "Sans préférence") : undefined, when, step > 3 ? `${form.firstName} ${form.lastName}` : undefined];
  const titles = ["Que souhaitez-vous faire ?", "Avec qui ?", "Quand vous arrange ?", "Vos coordonnées", "Tout est bon ?"];

  return (
    <main className="mx-auto grid max-w-[78rem] gap-10 px-5 py-8 md:px-10 lg:grid-cols-[1fr_19rem] lg:gap-16 lg:py-14">
      <div className="min-w-0">
        <div className="mb-6 flex min-h-11 items-center gap-3 text-ash">
          {step > 0 && <button type="button" onClick={() => history.back()} className="-ml-2 flex min-h-11 items-center gap-2 px-2 text-black hover:bg-mist"><ArrowLeft size={18} />Retour</button>}
          <span className="lg:hidden">Étape {step + 1} sur {STEPS.length}</span>
        </div>
        <div ref={top} tabIndex={-1} className="outline-none"><h1 className="text-[clamp(2rem,4.5vw,3.4rem)] leading-tight">{titles[step]}</h1></div>
        {notice && <p role="alert" className="appear mt-5 bg-badbg p-4 text-bad">{notice}</p>}

        <div key={step} className="appear mt-8">
          {step === 0 && (services.length === 0
            ? <p className="bg-mist p-5">La réservation en ligne n'est pas encore ouverte. Appelez le salon au {salon.phone}.</p>
            : <ul className="divide-y divide-line border-y border-line">
              {services.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => pickService(s)} className={cx("group flex w-full items-center gap-4 py-4 text-left transition-colors hover:bg-sandlight sm:gap-6", s.id === serviceId && "bg-sandlight")}>
                    <Photo src={s.photo_url} alt="" sizes="96px" className="size-20 shrink-0 sm:size-24" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-xl sm:text-2xl">{s.name}</span>
                      <span className="mt-1 line-clamp-2 text-ash max-sm:text-sm">{s.description}</span>
                    </span>
                    <span className="pr-3 text-right whitespace-nowrap sm:pr-5"><span className="block font-display text-xl sm:text-2xl">{euros(s.price_cents)}</span><span className="text-ash">{duration(s.duration_min)}</span></span>
                  </button>
                </li>
              ))}
            </ul>)}

          {step === 1 && (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              <li>
                <button type="button" onClick={() => pickStylist(null)} className="flex h-full w-full flex-col justify-between bg-black p-4 text-left text-white transition-colors hover:bg-coal">
                  <span className="font-display text-2xl leading-tight">Sans préférence</span>
                  <span className="mt-10 text-white/75">Le plus grand choix d'horaires</span>
                </button>
              </li>
              {able.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => pickStylist(s.id)} className="flex h-full w-full flex-col bg-mist text-left transition-colors hover:bg-sand">
                    <Photo src={s.photo_url} alt="" sizes="(min-width: 48rem) 25vw, 50vw" className="aspect-square w-full" />
                    <span className="p-4"><span className="block font-display text-xl leading-tight">{s.name}</span><span className="mt-1 block text-sm text-ash">{s.role}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {step === 2 && service && (
            <SlotPicker query={`service=${service.id}${stylistId ? `&stylist=${stylistId}` : ""}`} today={today} maxDays={salon.max_days} selected={start}
              onSelect={(s) => { setStart(s.iso); setNotice(""); requestId.current = ""; go(3); }}
              onLost={() => { setStart(null); setNotice("L'horaire que vous aviez choisi vient d'être pris. Choisissez-en un autre."); }} />
          )}

          {step === 3 && (
            <form noValidate onSubmit={checkDetails} className="grid max-w-2xl gap-5 sm:grid-cols-2">
              <Input label="Prénom" autoComplete="given-name" autoFocus maxLength={60} {...set("firstName")} />
              <Input label="Nom" autoComplete="family-name" maxLength={60} {...set("lastName")} />
              <Input label="Téléphone" type="tel" autoComplete="tel" maxLength={25} {...set("phone")} />
              <Input label="Adresse e-mail" type="email" autoComplete="email" hint="Pour recevoir la confirmation et le rappel." maxLength={200} {...set("email")} />
              <Textarea label="Commentaire (facultatif)" wrap="sm:col-span-2" maxLength={500} placeholder="Longueur souhaitée, allergie, première visite…" {...set("comment")} />
              <p className="text-sm text-ash sm:col-span-2">Vos données servent uniquement à gérer vos rendez-vous. <Link href="/confidentialite" target="_blank" className="underline">En savoir plus</Link></p>
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start">Vérifier ma réservation</Button>
            </form>
          )}

          {step === 4 && service && start && (
            <div className="max-w-2xl">
              <dl className="divide-y divide-line border-y border-line text-lg">
                {([["Prestation", `${service.name}, ${duration(service.duration_min)}`, 0], ["Avec", stylist?.name ?? "Premier coiffeur disponible", able.length > 1 ? 1 : null], ["Date", when, 2],
                  ["À votre nom", <>{form.firstName} {form.lastName}<br />{form.phone}<br /><span className="break-all">{form.email}</span></>, 3], ...(form.comment.trim() ? [["Commentaire", form.comment, 3]] : []), ["À régler au salon", euros(service.price_cents), null]] as [string, React.ReactNode, number | null][])
                  .map(([k, v, to]) => (
                    <div key={k} className="grid grid-cols-[1fr_auto] gap-x-4 py-4 sm:grid-cols-[11rem_1fr_auto]">
                      <dt className="text-ash max-sm:text-base">{k}</dt><dd className="min-w-0 max-sm:col-start-1">{v}</dd>
                      {to !== null && <button type="button" onClick={() => go(to)} className="text-base underline underline-offset-4 max-sm:col-start-2 max-sm:row-start-1" aria-label={`Modifier : ${k}`}>Modifier</button>}
                    </div>
                  ))}
              </dl>
              {salon.cancel_policy && <p className="mt-5 text-ash">{salon.cancel_policy}</p>}
              <Button onClick={confirm} busy={busy} className="mt-7 min-h-14 w-full px-10 text-lg sm:w-auto">{salon.auto_confirm ? "Confirmer le rendez-vous" : "Envoyer ma demande"}</Button>
            </div>
          )}
        </div>
      </div>

      <aside aria-label="Votre réservation" className="hidden lg:block">
        <ol className="sticky top-10">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className="relative flex gap-4 pb-8 last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:top-7 [&:not(:last-child)]:before:bottom-0 [&:not(:last-child)]:before:left-3.5 [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-line">
              <span className={cx("relative grid size-7 shrink-0 place-items-center rounded-full text-sm", i < step ? "bg-sand" : i === step ? "bg-black text-white" : "border border-line text-ash")}>{i < step ? <Check size={15} /> : i + 1}</span>
              <span className="min-w-0"><span className={cx("block leading-7", i === step ? "font-medium" : "text-ash")}>{s}</span>{i !== step && done[i] && <span className="block break-words">{done[i]}</span>}</span>
            </li>
          ))}
        </ol>
        {service && <p className="mt-8 flex justify-between border-t border-black pt-4 font-display text-xl"><span>{duration(service.duration_min)}</span><span>{euros(service.price_cents)}</span></p>}
      </aside>
    </main>
  );
}
