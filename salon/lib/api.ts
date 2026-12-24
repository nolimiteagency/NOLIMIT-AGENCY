import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { currentAdmin, type Admin } from "./auth";
import { getDb, type Db } from "./db";
import { AppError, fromDatabase } from "./errors";
import { getSalon } from "./salon";
import type { Salon } from "./types";

type Ctx = { req: Request; params: Record<string, string>; db: Db; salon: Salon };
type Route = (req: Request, ctx: { params: Promise<any> }) => Promise<Response>;

async function run(req: Request, ctx: { params: Promise<any> }, fn: (c: Ctx) => Promise<unknown>) {
  try {
    if (req.method !== "GET") {
      // Défense CSRF, en plus du cookie SameSite : la requête doit venir du site lui-même.
      const origin = req.headers.get("origin");
      const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
      if (origin && new URL(origin).host !== host) throw new AppError(403, "Origine refusée.");
    }
    const db = await getDb();
    const result = await fn({ req, params: (await ctx.params) ?? {}, db, salon: await getSalon(db) });
    if (result instanceof Response) return result;
    return NextResponse.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const known = e instanceof AppError ? e : fromDatabase(e);
    if (known) return NextResponse.json({ error: known.message, code: known.code }, { status: known.status });
    if (e instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const i of e.issues) fields[i.path.join(".")] ??= i.message;
      return NextResponse.json({ error: e.issues[0]?.message ?? "Données invalides.", code: "invalid", fields }, { status: 422 });
    }
    if (e instanceof SyntaxError) return NextResponse.json({ error: "Requête illisible." }, { status: 400 });
    console.error("[api]", req.method, new URL(req.url).pathname.replace(/[0-9a-f]{64}/, "…"), e);
    return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
  }
}

export const publicRoute = (fn: (c: Ctx) => Promise<unknown>): Route => (req, ctx) => run(req, ctx, fn);

export const adminRoute = (fn: (c: Ctx & { admin: Admin }) => Promise<unknown>): Route => (req, ctx) =>
  run(req, ctx, async (c) => {
    const admin = await currentAdmin();
    if (!admin || admin.salon_id !== c.salon.id) throw new AppError(401, "Session expirée. Reconnectez-vous.", "unauthenticated");
    return fn({ ...c, admin });
  });

export const clientIp = (req: Request) =>
  req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

export const uuid = z.uuid("Identifiant invalide.");
export const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);
export const required = (label: string, max = 120) => text(max).min(1, `${label} : champ obligatoire.`);
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide.");
export const dayField = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)), "Date invalide.");
export const email = z.string().trim().max(200).pipe(z.email("Adresse e-mail invalide."));
export const phone = z.string().trim().refine(
  (s) => /^\+?[\d\s().-]+$/.test(s) && s.replace(/\D/g, "").length >= 9 && s.replace(/\D/g, "").length <= 15, "Numéro de téléphone invalide.");
/** Images : fichier importé dans l'application, photo du projet, ou adresse https. */
export const imageUrl = z.string().trim().max(500)
  .refine((s) => /^(\/api\/media\/[0-9a-f-]{36}|\/photos\/[\w.-]+|https:\/\/\S+)$/.test(s), "Adresse d'image invalide.").nullable();
