import fs from "node:fs";
import path from "node:path";

/** Deux moteurs, un seul SQL : Postgres/Supabase avec DATABASE_URL, sinon PGlite (Postgres embarqué) pour la démo. */
export interface Q {
  query<T = Record<string, any>>(text: string, params?: unknown[]): Promise<T[]>;
}
export interface Db extends Q {
  exec(sql: string): Promise<void>;
  tx<T>(fn: (q: Q) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export const isDemo = () => !process.env.DATABASE_URL;

async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || url.includes("host=/");
  const sql = postgres(url, {
    max: Number(process.env.DATABASE_POOL ?? 10),
    idle_timeout: 20,
    prepare: false, // requis par le pooler de Supabase en mode transaction
    ssl: local ? false : "require",
    onnotice: () => {},
    types: { date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x } },
  });
  const wrap = (s: any): Q => ({
    query: async (text, params = []) => Array.from(await s.unsafe(text, params)) as any,
  });
  return {
    ...wrap(sql),
    exec: async (text) => { await sql.unsafe(text); },
    tx: (fn) => sql.begin((t: any) => fn(wrap(t))) as any,
    close: () => sql.end(),
  };
}

async function openEmbedded(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  if (dir) fs.mkdirSync(path.dirname(dir), { recursive: true });
  const pg = await PGlite.create({
    dataDir: dir, extensions: { btree_gist }, parsers: { 1082: (x: string) => x },
  });
  const wrap = (p: any): Q => ({ query: async (text, params = []) => (await p.query(text, params)).rows });
  return {
    ...wrap(pg),
    exec: async (text) => { await pg.exec(text); },
    tx: (fn) => pg.transaction((t) => fn(wrap(t))) as any,
    close: () => pg.close(),
  };
}

export const openDb = (o: { url?: string; dir?: string }) => (o.url ? openPostgres(o.url) : openEmbedded(o.dir));

export async function migrate(db: Db) {
  await db.exec("create table if not exists app_migrations (name text primary key, applied_at timestamptz not null default now()); alter table app_migrations enable row level security;");
  const done = new Set((await db.query<{ name: string }>("select name from app_migrations")).map((r) => r.name));
  const dir = path.join(process.cwd(), "supabase", "migrations");
  const applied: string[] = [];
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    const sql = fs.readFileSync(path.join(dir, name), "utf8");
    await db.exec(`begin;\n${sql}\ninsert into app_migrations (name) values ('${name}');\ncommit;`);
    applied.push(name);
  }
  return applied;
}

const store = globalThis as unknown as { __salonDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.__salonDb ??= (async () => {
    if (process.env.DATABASE_URL) return openDb({ url: process.env.DATABASE_URL });
    if (process.env.VERCEL) {
      // Le disque d'un hébergement serverless est éphémère : mieux vaut un refus clair que des rendez-vous perdus.
      throw new Error("DATABASE_URL est obligatoire en production : voir README.md, « Mise en ligne ».");
    }
    const db = await openDb({ dir: path.join(process.cwd(), ".data", "demo") });
    await migrate(db);
    const { seed } = await import("./seed");
    if (!(await db.query("select 1 from salons limit 1")).length) await seed(db);
    return db;
  })().catch((e) => {
    store.__salonDb = undefined;
    throw e;
  });
  return store.__salonDb;
}
