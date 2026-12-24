import fs from "node:fs";
import { migrate, openDb } from "../lib/db";
import { getSalon } from "../lib/salon";
import { createAdmin, seed } from "../lib/seed";

for (const f of [".env.local", ".env"]) if (fs.existsSync(f)) process.loadEnvFile(f);
const { DATABASE_URL: url, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
const fail = (m: string): never => { console.error(m); process.exit(1); };
if (!url) fail("DATABASE_URL manquante. Sans elle, la démo locale s'initialise toute seule avec `npm run dev`.");
const needAdmin = () => {
  if (!email || !password || password.length < 12) fail("Définissez ADMIN_EMAIL et ADMIN_PASSWORD (12 caractères minimum).");
  return { email: email!, password: password! };
};

async function main() {
  const db = await openDb({ url });
  try {
    const command = process.argv[2];
    if (command === "migrate") {
      const names = await migrate(db);
      console.log(names.length ? `Migrations appliquées : ${names.join(", ")}` : "Base déjà à jour.");
    } else if (command === "seed") {
      const admin = needAdmin();
      await migrate(db);
      if ((await db.query("select 1 from salons limit 1")).length) fail("Un salon existe déjà : rien n'a été modifié.");
      const blank = process.argv.includes("--vierge");
      await seed(db, admin, blank);
      console.log(`${blank ? "Salon créé, sans clients ni avis fictifs" : "Salon de démonstration créé"}. Connexion : ${admin.email}`);
    } else if (command === "admin") {
      const admin = needAdmin();
      await createAdmin(db, (await getSalon(db)).id, admin.email, admin.password);
      console.log(`Compte prêt : ${admin.email}`);
    } else fail("Usage : tsx scripts/db.ts migrate | seed [--vierge] | admin");
  } finally {
    await db.close();
  }
}
main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
