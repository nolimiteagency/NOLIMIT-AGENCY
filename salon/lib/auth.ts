import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { getDb, type Q } from "./db";
import { AppError } from "./errors";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const COOKIE = "salon_session";
const DAYS = 14;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await scrypt(password, salt, 32, COST)).toString("base64")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  const expected = Buffer.from(hash, "base64");
  return timingSafeEqual(await scrypt(password, Buffer.from(salt, "base64"), 32, COST), expected);
}
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Compteur partagé en base : fonctionne aussi avec plusieurs serveurs. */
export async function rateLimit(q: Q, key: string, max: number, minutes: number) {
  const [r] = await q.query<{ hits: number }>(
    `insert into rate_limits as l (key, reset_at) values ($1, now() + make_interval(mins => $2::int))
     on conflict (key) do update set
       hits = case when l.reset_at < now() then 1 else l.hits + 1 end,
       reset_at = case when l.reset_at < now() then excluded.reset_at else l.reset_at end
     returning hits`, [sha(key), minutes]);
  if (r.hits > max) throw new AppError(429, "Trop de tentatives. Patientez quelques minutes avant de réessayer.", "rate_limited");
}

export type Admin = { id: string; email: string; name: string; salon_id: string };

// Comparée quand l'adresse est inconnue, pour que le temps de réponse ne révèle pas les comptes existants.
let decoy: Promise<string> | undefined;

export async function login(email: string, password: string, ip: string) {
  const db = await getDb();
  await rateLimit(db, `login:ip:${ip}`, 20, 15);
  await rateLimit(db, `login:mail:${email.toLowerCase()}`, 8, 15);
  const [user] = await db.query<Admin & { password_hash: string }>("select * from users where lower(email) = lower($1)", [email]);
  const ok = await verifyPassword(password, user?.password_hash ?? (await (decoy ??= hashPassword("decoy"))));
  if (!user || !ok) throw new AppError(401, "E-mail ou mot de passe incorrect.", "bad_credentials");
  await db.query("delete from rate_limits where key = $1", [sha(`login:mail:${email.toLowerCase()}`)]);
  await startSession(user.id);
}

export async function startSession(userId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  await db.query("delete from sessions where expires_at < now()");
  await db.query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))", [sha(token), userId, DAYS]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400,
  });
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).query("delete from sessions where token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

export async function currentAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [u] = await (await getDb()).query<Admin>(
    `select u.id, u.email, u.name, u.salon_id from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`, [sha(token)]);
  return u ?? null;
}

export async function changePassword(admin: Admin, current: string, next: string) {
  const db = await getDb();
  await rateLimit(db, `password:${admin.id}`, 8, 15);
  const [u] = await db.query<{ password_hash: string }>("select password_hash from users where id = $1", [admin.id]);
  if (!(await verifyPassword(current, u.password_hash))) throw new AppError(400, "Le mot de passe actuel est incorrect.");
  await db.query("update users set password_hash = $2 where id = $1", [admin.id, await hashPassword(next)]);
  await db.query("delete from sessions where user_id = $1", [admin.id]); // déconnecte les autres appareils
  await startSession(admin.id);
}
