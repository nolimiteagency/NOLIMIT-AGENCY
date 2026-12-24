import { getDb, type Q } from "./db";
import { AppError } from "./errors";
import type { OpeningHour, Photo, Review, Salon, Service, Stylist } from "./types";

/** Une installation sert un salon. SALON_ID permet d'en choisir un si la base en contient plusieurs. */
export async function getSalon(q?: Q): Promise<Salon> {
  q ??= await getDb();
  const id = process.env.SALON_ID;
  const [s] = id
    ? await q.query<Salon>("select * from salons where id = $1", [id])
    : await q.query<Salon>("select * from salons order by created_at limit 1");
  if (!s) throw new AppError(503, "Aucun salon en base : lancez `npm run db:seed`.");
  return s;
}

export async function listServices(q: Q, salonId: string, onlyActive = false): Promise<Service[]> {
  const rows = await q.query<Service>(
    `select s.id, s.name, s.description, s.price_cents, s.duration_min, s.photo_url, s.active, s.position
     from services s where s.salon_id = $1 ${onlyActive ? "and s.active" : ""} order by s.position, s.created_at`, [salonId]);
  const links = await q.query<{ service_id: string; stylist_id: string }>(
    `select ss.service_id, ss.stylist_id from stylist_services ss join stylists st on st.id = ss.stylist_id
     where ss.salon_id = $1 ${onlyActive ? "and st.active" : ""}`, [salonId]);
  return rows.map((s) => ({ ...s, stylist_ids: links.filter((l) => l.service_id === s.id).map((l) => l.stylist_id) }));
}

export const listStylists = (q: Q, salonId: string, onlyActive = false) =>
  q.query<Stylist>(
    `select id, name, role, bio, photo_url, active, position from stylists
     where salon_id = $1 ${onlyActive ? "and active" : ""} order by position, created_at`, [salonId]);

export const listOpeningHours = async (q: Q, salonId: string) =>
  (await q.query<OpeningHour>("select weekday, is_open, opens::text, closes::text from opening_hours where salon_id = $1 order by weekday", [salonId]))
    .map((h) => ({ ...h, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) }));

export const listReviews = (q: Q, salonId: string) =>
  q.query<Review>("select id, author, body, rating from reviews where salon_id = $1 order by created_at desc", [salonId]);

export const listPhotos = (q: Q, salonId: string) =>
  q.query<Photo>("select id, url, alt from gallery_photos where salon_id = $1 order by position, id", [salonId]);
