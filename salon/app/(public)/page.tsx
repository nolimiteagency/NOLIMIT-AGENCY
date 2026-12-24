import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ButtonLink, Cut, Photo } from "@/components/ui";
import { cx } from "@/lib/cx";
import { findSlots } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { duration, euros, formatDay, WEEKDAYS } from "@/lib/format";
import { getSalon, listOpeningHours, listPhotos, listReviews, listServices, listStylists } from "@/lib/salon";
import { addDays, today, weekday } from "@/lib/time";

const hour = (t: string) => t.replace(":", "h");

export default async function Home() {
  const db = await getDb(), salon = await getSalon(db);
  const services = (await listServices(db, salon.id, true)).filter((s) => s.stylist_ids.length);
  const stylists = await listStylists(db, salon.id, true), hours = await listOpeningHours(db, salon.id);
  const reviews = await listReviews(db, salon.id), photos = await listPhotos(db, salon.id);
  const day = today(salon.timezone), first = services[0];

  // Trois prochains horaires libres, un par demi-journée pour laisser un vrai choix
  const next: { day: string; time: string; iso: string }[] = [];
  if (first) {
    const slots = await findSlots(db, salon, { duration: first.duration_min, stylistIds: first.stylist_ids, from: day, to: addDays(day, 14) });
    for (const [d, list] of Object.entries(slots)) {
      for (const s of [list.find((x) => x.time < "12:00"), list.find((x) => x.time >= "12:00")]) if (s && next.length < 3) next.push({ day: d, time: s.time, iso: s.iso });
    }
  }
  const when = (d: string) => d === day ? "Aujourd'hui" : d === addDays(day, 1) ? "Demain" : formatDay(d, { weekday: "long", day: "numeric", month: "short" });
  const address = `${salon.address}, ${salon.postal_code} ${salon.city}`;
  const jsonLd = {
    "@context": "https://schema.org", "@type": "HairSalon", name: salon.name, telephone: salon.phone, email: salon.email,
    address: { "@type": "PostalAddress", streetAddress: salon.address, postalCode: salon.postal_code, addressLocality: salon.city, addressCountry: "FR" },
    openingHoursSpecification: hours.filter((h) => h.is_open).map((h) => ({
      "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][h.weekday - 1], opens: h.opens, closes: h.closes,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader salon={salon} overlay />
      <main>
        <section className="relative bg-black text-white lg:h-[max(44rem,100svh)]">
          <Photo src="/photos/hero.jpg" alt="Une coiffeuse coupe un carré brun aux ciseaux" priority position="78% 40%" className="h-[max(34rem,82svh)] !bg-coal lg:absolute lg:inset-0 lg:h-full" />
          <div className="absolute inset-x-0 top-0 h-[max(34rem,82svh)] bg-linear-to-t from-black/75 via-black/15 to-black/40 lg:h-full lg:bg-linear-to-r lg:from-black/70 lg:via-black/20 lg:to-black/10" />
          <div className="absolute inset-x-0 top-0 flex h-[max(34rem,82svh)] flex-col justify-end px-5 pb-10 md:px-10 lg:h-full lg:pb-14">
            <div className="mx-auto w-full max-w-[83rem]">
              <h1 className="text-[clamp(4rem,19vw,13rem)] leading-[0.86] font-medium tracking-[-0.045em]" aria-label={salon.name}>
                {salon.name.split(" ").map((w, i) => <span key={i} className="block" aria-hidden><Cut>{w}</Cut></span>)}
              </h1>
              <p className="mt-7 max-w-md text-lg leading-relaxed text-white/90 md:text-xl">{salon.tagline}</p>
              <ButtonLink href="/reserver" variant="sand" className="mt-7 min-h-14 px-8 text-lg">Prendre rendez-vous</ButtonLink>
            </div>
          </div>
          {next.length > 0 && (
            <aside aria-label="Prochains horaires libres" className="relative bg-white p-6 text-black lg:absolute lg:right-10 lg:bottom-14 lg:w-[23rem]">
              <h2 className="text-xl">Prochains horaires libres</h2>
              <p className="mt-1 text-ash">{first.name}, {euros(first.price_cents)}</p>
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {next.map((s) => (
                  <li key={s.iso}>
                    <Link href={`/reserver?prestation=${first.id}&horaire=${encodeURIComponent(s.iso)}`} className="flex min-h-13 items-center justify-between transition-[padding] hover:bg-sandlight hover:px-3">
                      <span>{when(s.day)}</span><span className="font-display text-2xl tabular-nums">{hour(s.time)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </section>

        {salon.about && (
          <section className="mx-auto grid max-w-[83rem] items-center gap-10 px-5 py-20 md:px-10 lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:py-32">
            <div>
              <h2 className="sr-only">Le salon</h2>
              <p className="font-display text-[clamp(1.6rem,2.7vw,2.5rem)] leading-[1.3]">{salon.about}</p>
            </div>
            <Photo src="/photos/salon.jpg" alt="L'intérieur du salon, fauteuils noirs face aux miroirs" sizes="(min-width: 64rem) 42vw, 100vw" className="aspect-[4/5]" />
          </section>
        )}

        <section id="prestations" className="scroll-mt-8 bg-mist px-5 py-20 md:px-10 lg:py-28">
          <div className="mx-auto max-w-[78rem]">
            <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] leading-none">Prestations</h2>
            <p className="mt-4 max-w-xl text-lg text-ash">Le prix annoncé est le prix payé. Shampoing et diagnostic compris.</p>
            <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((s) => (
                <li key={s.id} className="flex flex-col bg-white">
                  <Photo src={s.photo_url} alt="" sizes="(min-width: 64rem) 33vw, (min-width: 40rem) 50vw, 100vw" className="aspect-[4/3]" />
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-2xl">{s.name}</h3>
                      <p className="font-display text-2xl whitespace-nowrap">{euros(s.price_cents)}</p>
                    </div>
                    <p className="mt-3 flex-1 leading-relaxed text-ash">{s.description}</p>
                    <div className="mt-6 flex items-center justify-between gap-4">
                      <span>{duration(s.duration_min)}</span>
                      <ButtonLink href={`/reserver?prestation=${s.id}`} variant="outline" small aria-label={`Réserver : ${s.name}`}>Réserver</ButtonLink>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {stylists.length > 0 && (
          <section id="equipe" className="mx-auto max-w-[83rem] scroll-mt-8 px-5 py-20 md:px-10 lg:py-28">
            <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] leading-none">Qui vous coiffe</h2>
            <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
              {stylists.map((s) => (
                <li key={s.id}>
                  <Photo src={s.photo_url} alt={`Portrait de ${s.name}`} sizes="(min-width: 64rem) 33vw, 100vw" className="aspect-[4/5]" />
                  <h3 className="mt-5 text-2xl">{s.name}</h3>
                  <p className="text-ash">{s.role}</p>
                  <p className="mt-3 max-w-sm leading-relaxed">{s.bio}</p>
                  <Link href={`/reserver?coiffeur=${s.id}`} className="mt-3 inline-block py-2 underline underline-offset-6 hover:no-underline">Réserver avec {s.name.split(" ")[0]}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {photos.length > 0 && (
          <section id="galerie" className="scroll-mt-8 bg-black px-5 py-20 text-white md:px-10 lg:py-28">
            <div className="mx-auto max-w-[78rem]">
              <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] leading-none">Sorties du fauteuil</h2>
              <div className="mt-12 grid auto-rows-[11rem] grid-cols-2 gap-3 md:auto-rows-[15rem] md:grid-cols-4 lg:auto-rows-[18rem]">
                {photos.map((p, i) => (
                  <Photo key={p.id} src={p.url} alt={p.alt} sizes="(min-width: 48rem) 50vw, 100vw" className={cx(i % 5 === 0 ? "col-span-2 row-span-2" : i % 5 === 4 && photos.length % 5 === 0 ? "max-md:col-span-2 max-md:row-span-2" : "")} />
                ))}
              </div>
            </div>
          </section>
        )}

        {reviews.length > 0 && (
          <section id="avis" className="scroll-mt-8 bg-sand px-5 py-20 md:px-10 lg:py-28">
            <div className="mx-auto max-w-[78rem]">
              <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] leading-none">Ce qu'en disent les clients</h2>
              <ul className="mt-12 gap-x-16 md:columns-2">
                {reviews.map((r) => (
                  <li key={r.id} className="mb-10 break-inside-avoid border-t border-black pt-5">
                    <p className="font-display text-[1.6rem] leading-snug">{r.body}</p>
                    <p className="mt-4 flex justify-between"><span>{r.author}</span><span aria-label={`Note : ${r.rating} sur 5`}>{r.rating}/5</span></p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section id="infos" className="mx-auto grid max-w-[83rem] scroll-mt-8 gap-14 px-5 py-20 md:px-10 lg:grid-cols-2 lg:gap-20 lg:py-28">
          <div>
            <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] leading-none">Nous trouver</h2>
            <address className="mt-8 space-y-1 text-xl not-italic">
              <p>{salon.address}</p><p>{salon.postal_code} {salon.city}</p>
              <p className="pt-5"><a className="underline-offset-4 hover:underline" href={`tel:${salon.phone.replace(/\s/g, "")}`}>{salon.phone}</a></p>
              <p className="break-words"><a className="underline-offset-4 hover:underline" href={`mailto:${salon.email}`}>{salon.email}</a></p>
            </address>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/reserver">Prendre rendez-vous</ButtonLink>
              <a className="inline-flex min-h-12 items-center border border-black px-6 font-medium transition-colors hover:bg-black hover:text-white" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}>Itinéraire</a>
            </div>
          </div>
          <div>
            <h3 className="text-2xl">Horaires</h3>
            <table className="mt-5 w-full text-lg">
              <tbody>
                {hours.map((h) => (
                  <tr key={h.weekday} className={cx("border-t border-line", h.weekday === weekday(day) && "bg-sandlight font-medium")}>
                    <th scope="row" className="px-3 py-3 text-left font-[inherit]">{WEEKDAYS[h.weekday - 1]}</th>
                    <td className={cx("px-3 py-3 text-right tabular-nums", !h.is_open && "text-ash")}>{h.is_open ? `${hour(h.opens)} – ${hour(h.closes)}` : "Fermé"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <SiteFooter salon={salon} />
      <div className="fixed inset-x-0 bottom-0 z-10 bg-white p-3 shadow-[0_-8px_24px_rgb(0_0_0/0.12)] lg:hidden">
        <ButtonLink href="/reserver" className="w-full">Prendre rendez-vous</ButtonLink>
      </div>
    </>
  );
}
