/** Hors Vercel (serveur classique ou démo locale), les rappels tournent dans le processus. Sur Vercel : voir vercel.json. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL) return;
  const g = globalThis as unknown as { __salonTimer?: NodeJS.Timeout };
  if (g.__salonTimer) return;
  g.__salonTimer = setInterval(async () => {
    try {
      const { getDb } = await import("./lib/db");
      const { runMaintenance } = await import("./lib/bookings");
      const { flushEmails } = await import("./lib/emails");
      await runMaintenance(await getDb());
      await flushEmails(100);
    } catch (e) {
      console.error("[rappels]", e);
    }
  }, 5 * 60_000);
  g.__salonTimer.unref();
}
