import type { Db, Q } from "./db";
import { hashPassword } from "./auth";
import { addDays, daysBetween, today, toMinutes, toUtc, weekday } from "./time";

export const DEMO_EMAIL = "admin@coupefranche.example";
export const DEMO_PASSWORD = "demo-coupe-franche";

const TZ = "Europe/Paris";

// Tirage pseudo-aléatoire à graine fixe : la démo est identique à chaque installation.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const insertRows = (q: Q, table: string, columns: string, rows: object[]) =>
  q.query(`insert into ${table} (${columns}) select ${columns} from jsonb_populate_recordset(null::${table}, ($1::text)::jsonb)`, [JSON.stringify(rows)]);

const SERVICES = [
  ["Coupe et brushing", "Diagnostic, shampoing, coupe sur cheveux humides puis finition au brushing.", 6200, 60, "coupe"],
  ["Coupe courte", "Coupe aux ciseaux ou à la tondeuse, contours nets, coiffage compris.", 3400, 30, "courte"],
  ["Brushing", "Lisse, souple ou bouclé, selon la tenue que vous cherchez.", 3800, 45, "brushing"],
  ["Couleur", "Coloration racines ou complète, sans ammoniaque, avec soin fixateur.", 7800, 90, "couleur"],
  ["Balayage", "Éclaircissement à main levée, patine et brushing. Un résultat qui repousse bien.", 13500, 150, "balayage"],
  ["Soin profond", "Bain de vapeur, masque reconstructeur et massage du cuir chevelu.", 4500, 45, "soin"],
] as const;

const STYLISTS = [
  { name: "Camille Arnaud", role: "Fondatrice, spécialiste de la coupe", bio: "Quinze ans de coupe au carré, et toujours la même exigence sur la ligne de nuque.", photo: "camille", services: [0, 1, 2, 5],
    week: [["09:00", "18:00"], ["09:00", "18:00"], null, ["09:00", "19:00"], ["09:00", "19:00"], ["09:00", "17:00"], null] },
  { name: "Idris Benali", role: "Coupes courtes et texturées", bio: "Dégradés, boucles et cheveux courts. Travaille au ciseau autant qu'à la tondeuse.", photo: "idris", services: [0, 1, 2],
    week: [null, ["10:00", "18:00"], null, ["10:00", "19:00"], ["10:00", "19:00"], ["09:00", "17:00"], null] },
  { name: "Léonie Marchand", role: "Coloriste", bio: "Balayages fondus et couleurs qui vieillissent bien. Commence toujours par un vrai diagnostic.", photo: "leonie", services: [2, 3, 4, 5],
    week: [["09:00", "17:00"], ["09:00", "18:00"], null, ["09:00", "19:00"], ["09:00", "18:00"], null, null] },
];

const FIRST = ["Inès", "Louise", "Mehdi", "Chloé", "Antoine", "Sarah", "Jeanne", "Karim", "Alice", "Hugo", "Fatou", "Margaux", "Paul", "Nadia", "Zoé", "Thomas", "Élodie", "Samuel", "Clara", "Yasmine", "Victor", "Anaïs", "Rachid", "Lucie", "Maxime", "Awa", "Juliette", "Bastien", "Manon", "Omar", "Agathe", "Simon", "Leïla", "Pauline", "Noé", "Camélia", "Rose", "Damien", "Sofia", "Gabriel", "Marion", "Théo", "Aminata", "Hélène"];
const LAST = ["Lefèvre", "Moreau", "Haddad", "Garnier", "Roche", "Cohen", "Dubois", "Mansouri", "Perrin", "Leroy", "Diallo", "Fontaine", "Girard", "Belkacem", "Renaud", "Barbier", "Noël", "Weber", "Dupuis", "Amrani", "Colin", "Picard"];
const NOTES = ["Cuir chevelu sensible, éviter l'eau trop chaude.", "Préfère être coiffée sans parfum.", "Couleur : 6.1 + 7.13, pause 35 min.", "Épi marqué à l'arrière droit.", "Souhaite garder de la longueur, tester un dégradé très léger.", "Vient souvent avec sa fille, prévoir un siège."];
const REVIEWS = [
  ["Louise G.", "Camille a compris en deux phrases ce que je voulais. Trois mois plus tard, la coupe tombe toujours bien.", 5],
  ["Mehdi H.", "Réservé dans le métro, coiffé le lendemain matin. Dégradé impeccable et aucun retard.", 5],
  ["Sarah C.", "Léonie m'a déconseillé la couleur que je demandais, et elle avait raison. Le balayage est très naturel.", 5],
  ["Antoine R.", "Salon calme, pas de musique à fond. J'y emmène maintenant mon père.", 4],
] as const;
const GALLERY = [
  ["/photos/galerie-1.svg", "Carré brun lisse, ligne nette"], ["/photos/balayage.svg", "Balayage miel sur cheveux longs"],
  ["/photos/galerie-2.svg", "Cheveux bouclés naturels, volume travaillé"], ["/photos/courte.svg", "Coupe courte texturée aux ciseaux"],
  ["/photos/galerie-3.svg", "Chignon bas"],
];

export async function createAdmin(q: Q, salonId: string, email: string, password: string, name = "") {
  await q.query(
    `insert into users (salon_id, email, name, password_hash) values ($1, $2, $3, $4)
     on conflict (lower(email)) do update set password_hash = excluded.password_hash`, [salonId, email, name, await hashPassword(password)]);
}

export async function seed(db: Db, admin = { email: DEMO_EMAIL, password: DEMO_PASSWORD }, blank = false) {
  const rnd = random(20);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  await db.tx(async (q) => {
    const [salon] = await q.query<{ id: string }>(
      `insert into salons (name, tagline, about, address, postal_code, city, phone, email, instagram, buffer_min, cancel_policy)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 5, $10) returning id`,
      ["Coupe Franche", "Une ligne nette, pensée pour tenir jusqu'au prochain rendez-vous.",
        "Trois coiffeurs, six fauteuils et une seule idée : une bonne coupe doit se recoiffer toute seule le matin. Nous prenons le temps du diagnostic, nous travaillons un client à la fois et nous annonçons le prix avant de commencer.",
        "14 rue de Paradis", "75010", "Paris", "01 99 00 14 14", "bonjour@coupefranche.example", "coupefranche.demo",
        "Annulation et modification gratuites en ligne jusqu'à 24 heures avant le rendez-vous. Passé ce délai, merci d'appeler le salon."]);
    const sid = salon.id;
    await createAdmin(q, sid, admin.email, admin.password, "Camille");

    const open = [["09:00", "18:00"], ["09:00", "18:00"], null, ["09:00", "19:00"], ["09:00", "19:00"], ["09:00", "17:00"], null];
    await insertRows(q, "opening_hours", "salon_id, weekday, is_open, opens, closes",
      open.map((o, i) => ({ salon_id: sid, weekday: i + 1, is_open: !!o, opens: o?.[0] ?? "09:00", closes: o?.[1] ?? "18:00" })));

    const services: { id: string; name: string; price: number; min: number }[] = [];
    for (const [i, [name, description, price, min, photo]] of SERVICES.entries()) {
      const [r] = await q.query<{ id: string }>(
        "insert into services (salon_id, name, description, price_cents, duration_min, photo_url, position) values ($1, $2, $3, $4, $5, $6, $7) returning id",
        [sid, name, description, price, min, `/photos/${photo}.svg`, i]);
      services.push({ id: r.id, name, price, min });
    }

    // Clients
    const clients: { id: string; since: string | null }[] = [];
    const emails = new Set<string>();
    const plain = (s: string) => s.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase();
    for (let i = 0; i < 72; i++) {
      const first = FIRST[i % FIRST.length], last = LAST[(i * 7 + Math.floor(i / FIRST.length) * 3) % LAST.length];
      let email = `${plain(first)}.${plain(last)}@example.com`;
      if (emails.has(email)) email = email.replace("@", `${i}@`);
      emails.add(email);
      const n = String(1000 + i * 113).padStart(4, "0").slice(-4);
      const [c] = await q.query<{ id: string }>(
        "insert into clients (salon_id, first_name, last_name, phone, email, notes) values ($1, $2, $3, $4, $5, $6) returning id",
        [sid, first, last, `06 39 98 ${n.slice(0, 2)} ${n.slice(2)}`, email, i % 5 === 0 ? pick(NOTES) : ""]);
      clients.push({ id: c.id, since: null });
    }

    const now = Date.now(), day0 = today(TZ);
    const rows: Record<string, unknown>[] = [];
    const blocks: Record<string, unknown>[] = [];
    let k = 0;
    for (const [i, s] of STYLISTS.entries()) {
      const [st] = await q.query<{ id: string }>(
        "insert into stylists (salon_id, name, role, bio, photo_url, position) values ($1, $2, $3, $4, $5, $6) returning id",
        [sid, s.name, s.role, s.bio, `/photos/${s.photo}.svg`, i]);
      await insertRows(q, "stylist_services", "stylist_id, service_id, salon_id",
        s.services.map((n) => ({ stylist_id: st.id, service_id: services[n].id, salon_id: sid })));
      await insertRows(q, "working_hours", "stylist_id, salon_id, weekday, is_open, starts, ends, break_start, break_end",
        s.week.map((w, d) => ({
          stylist_id: st.id, salon_id: sid, weekday: d + 1, is_open: !!w, starts: w?.[0] ?? "09:00", ends: w?.[1] ?? "18:00",
          break_start: w ? (i === 1 ? "13:00" : "12:30") : null, break_end: w ? (i === 1 ? "14:00" : "13:30") : null,
        })));

      // Congés à venir
      const leave = addDays(day0, 33 + i * 9);
      if (i !== 1) await q.query("insert into time_off (stylist_id, salon_id, first_day, last_day, reason) values ($1, $2, $3, $4, $5)", [st.id, sid, leave, addDays(leave, 6), "Congés"]);

      for (const day of daysBetween(addDays(day0, -70), addDays(day0, 21))) {
        const w = s.week[weekday(day) - 1];
        if (!w) continue;
        const ahead = (Date.parse(day) - Date.parse(day0)) / 86_400_000;
        const density = ahead <= 1 ? 0.72 : Math.max(0.12, 0.66 - ahead * 0.028);
        const lunch = i === 1 ? [780, 840] : [750, 810];
        for (const [from, to] of [[toMinutes(w[0]!), lunch[0]], [lunch[1], toMinutes(w[1]!)]]) {
          let m = from;
          while (m < to) {
            const svc = services[pick(s.services)];
            if (rnd() > density || m + svc.min > to) { m += 30; continue; }
            const start = toUtc(day, m, TZ), end = new Date(+start + svc.min * 60_000);
            const past = +end < now, r = rnd();
            const status = past ? (r < 0.05 ? "cancelled" : r < 0.075 ? "no_show" : "completed") : r < 0.07 ? "cancelled" : r < 0.2 ? "pending" : "confirmed";
            // Les clients réguliers reviennent ; les nouveaux arrivent progressivement.
            const pool = Math.min(clients.length, 30 + Math.floor((ahead + 70) * 0.6));
            const c = clients[Math.floor(rnd() * pool)];
            const created = new Date(Math.min(+start - (1 + rnd() * 9) * 86_400_000, now - 3 * 3_600_000 - k * 1000));
            if (!c.since || created.toISOString() < c.since) c.since = created.toISOString();
            rows.push({
              salon_id: sid, stylist_id: st.id, service_id: svc.id, client_id: c.id, service_name: svc.name, price_cents: svc.price,
              starts_at: start, ends_at: end, busy_until: new Date(+end + 5 * 60_000), status,
              comment: rnd() < 0.1 ? pick(["Cheveux très épais, prévoir un peu plus de temps.", "Je voudrais couper environ 10 cm.", "Première visite au salon.", "J'apporte une photo."]) : "",
              source: rnd() < 0.75 ? "online" : "admin", created_at: created,
              cancelled_at: status === "cancelled" ? created : null, cancelled_by: status === "cancelled" ? pick(["client", "salon"]) : null,
              // Seuls les rendez-vous pris ensuite déclenchent un rappel.
              reminder_sent_at: +start - now < 24 * 3_600_000 ? created : null,
            });
            k++;
            m = Math.ceil((m + svc.min + 5) / 15) * 15;
          }
        }
      }
      // Un créneau bloqué dans les prochains jours ouvrés
      const free = daysBetween(addDays(day0, 2), addDays(day0, 9)).find((d) => s.week[weekday(d) - 1])!;
      const at = toUtc(free, 16 * 60, TZ), until = new Date(+at + 3_600_000);
      if (!rows.some((r) => r.stylist_id === st.id && r.status !== "cancelled" && +(r.starts_at as Date) < +until && +(r.ends_at as Date) > +at)) {
        blocks.push({ stylist_id: st.id, salon_id: sid, starts_at: at, ends_at: until, reason: pick(["Formation", "Rendez-vous fournisseur"]) });
      }
    }
    await insertRows(q, "appointments",
      "salon_id, stylist_id, service_id, client_id, service_name, price_cents, starts_at, ends_at, busy_until, status, comment, source, created_at, cancelled_at, cancelled_by, reminder_sent_at",
      rows);
    if (blocks.length) await insertRows(q, "blocks", "stylist_id, salon_id, starts_at, ends_at, reason", blocks);
    for (const c of clients) if (c.since) await q.query("update clients set created_at = $2 where id = $1", [c.id, c.since]);

    for (const [i, [author, body, rating]] of REVIEWS.entries()) {
      await q.query("insert into reviews (salon_id, author, body, rating, created_at) values ($1, $2, $3, $4, now() - make_interval(days => $5::int))", [sid, author, body, rating, i * 9]);
    }
    for (const [i, [url, alt]] of GALLERY.entries()) {
      await q.query("insert into gallery_photos (salon_id, url, alt, position) values ($1, $2, $3, $4)", [sid, url, alt, i]);
    }
    // Pour un vrai salon : on garde la structure à personnaliser, sans clients, rendez-vous ni avis fictifs.
    if (blank) for (const t of ["appointments", "blocks", "time_off", "clients", "reviews"]) await q.query(`delete from ${t} where salon_id = $1`, [sid]);
  });
}
