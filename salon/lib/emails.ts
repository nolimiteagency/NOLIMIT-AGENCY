import type { Q } from "./db";
import { getDb } from "./db";
import { duration, euros, formatDate, formatTime } from "./format";
import type { Salon } from "./types";

export type EmailKind = "confirmation" | "pending" | "accepted" | "rescheduled" | "cancelled" | "reminder" | "salon_new" | "salon_cancelled" | "salon_moved";
export const EMAIL_LABELS: Record<EmailKind, string> = {
  confirmation: "Confirmation", pending: "Demande reçue", accepted: "Demande acceptée", rescheduled: "Rendez-vous déplacé",
  cancelled: "Annulation", reminder: "Rappel", salon_new: "Alerte salon : réservation",
  salon_cancelled: "Alerte salon : annulation", salon_moved: "Alerte salon : déplacement",
};

export function appUrl() {
  const vercel = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
  return (process.env.APP_URL ?? (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, "");
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Details = {
  id: string; starts_at: Date; ends_at: Date; service_name: string; price_cents: number; stylist_name: string; manage_token: string;
  first_name: string; last_name: string; email: string | null; phone: string; comment: string; booked_name: string; booked_phone: string;
};

function render(salon: Salon, kind: EmailKind, a: Details) {
  const when = `${formatDate(a.starts_at, salon.timezone)} à ${formatTime(a.starts_at, salon.timezone)}`;
  const forSalon = kind.startsWith("salon_");
  const who = a.booked_name || `${a.first_name} ${a.last_name}`.trim();
  const copy: Record<EmailKind, [subject: string, title: string, intro: string]> = {
    confirmation: [`Rendez-vous confirmé : ${when}`, "Votre rendez-vous est confirmé", `Bonjour ${a.first_name}, nous vous attendons.`],
    pending: [`Demande reçue : ${when}`, "Votre demande est bien reçue", `Bonjour ${a.first_name}, le créneau vous est réservé. Le salon vous confirme le rendez-vous rapidement.`],
    accepted: [`Rendez-vous confirmé : ${when}`, "Le salon a confirmé votre rendez-vous", `Bonjour ${a.first_name}, nous vous attendons.`],
    rescheduled: [`Rendez-vous déplacé : ${when}`, "Votre rendez-vous a changé", `Bonjour ${a.first_name}, voici les informations à jour.`],
    cancelled: [`Rendez-vous annulé : ${when}`, "Votre rendez-vous est annulé", `Bonjour ${a.first_name}, ce rendez-vous n'a plus lieu.`],
    reminder: [`Rappel : ${when}`, "À très bientôt", `Bonjour ${a.first_name}, un rappel de votre prochain rendez-vous.`],
    salon_new: [`Nouvelle réservation : ${who}, ${when}`, "Nouvelle réservation en ligne", `${who} vient de réserver.`],
    salon_cancelled: [`Annulation : ${who}, ${when}`, "Un client a annulé", `${who} a annulé. Le créneau est de nouveau ouvert à la réservation.`],
    salon_moved: [`Déplacement : ${who}, ${when}`, "Un client a déplacé son rendez-vous", `${who} a choisi un nouvel horaire.`],
  };
  const [subject, title, intro] = copy[kind];
  const rows: [string, string][] = [
    ["Date", when], ["Prestation", `${a.service_name}, ${duration(Math.round((+a.ends_at - +a.starts_at) / 60000))}`],
    ["Avec", a.stylist_name], ["Prix", euros(a.price_cents)],
  ];
  if (forSalon) {
    rows.push(["Client", who], ["Téléphone", a.booked_phone || a.phone]);
    if (a.comment) rows.push(["Commentaire", a.comment]);
  } else if (salon.address) rows.push(["Adresse", `${salon.address}, ${salon.postal_code} ${salon.city}`]);

  const link = forSalon ? `${appUrl()}/admin/calendrier` : kind === "cancelled" ? `${appUrl()}/reserver` : `${appUrl()}/rdv/${a.manage_token}`;
  const action = forSalon ? "Ouvrir le calendrier" : kind === "cancelled" ? "Reprendre rendez-vous" : "Modifier ou annuler";
  const policy = !forSalon && kind !== "cancelled" && salon.cancel_policy ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6b6c6e">${esc(salon.cancel_policy)}</p>` : "";
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title>
<body style="margin:0;background:#f1f1f0;font-family:Helvetica,Arial,sans-serif;color:#000">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff">
<tr><td style="background:#000;color:#fff;padding:22px 32px;font-size:20px">${esc(salon.name)}</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;font-weight:500">${esc(title)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6">${esc(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;border-top:1px solid #ddd">
${rows.map(([k, v]) => `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #ddd;color:#6b6c6e;width:110px;vertical-align:top">${esc(k)}</td><td style="padding:12px 0;border-bottom:1px solid #ddd">${esc(v)}</td></tr>`).join("\n")}
</table>
<p style="margin:28px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;padding:14px 24px;font-size:15px">${action}</a></p>
${policy}</td></tr>
<tr><td style="padding:20px 32px;background:#d8c9b2;font-size:13px;line-height:1.6">${esc([salon.name, salon.address && `${salon.address}, ${salon.postal_code} ${salon.city}`, salon.phone].filter(Boolean).join(" – "))}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html };
}

/** À appeler dans la transaction du rendez-vous : l'e-mail n'existe que si le rendez-vous est enregistré. */
export async function queueEmail(q: Q, salon: Salon, appointmentId: string, kind: EmailKind) {
  const [a] = await q.query<Details>(
    `select a.*, s.name stylist_name, c.first_name, c.last_name, c.email, c.phone
     from appointments a join stylists s on s.id = a.stylist_id join clients c on c.id = a.client_id where a.id = $1`, [appointmentId]);
  const to = kind.startsWith("salon_") ? salon.email : a?.email;
  if (!a || !to) return;
  const { subject, html } = render(salon, kind, a);
  await q.query("insert into emails (salon_id, appointment_id, kind, to_email, subject, html) values ($1, $2, $3, $4, $5, $6)",
    [salon.id, appointmentId, kind, to, subject, html]);
}

export const emailProvider = (): "resend" | "gmail" | null =>
  process.env.RESEND_API_KEY && process.env.EMAIL_FROM ? "resend"
    : process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD ? "gmail" : null;

async function deliver(m: { id: string; to: string; subject: string; html: string; salon: string; replyTo: string }) {
  if (emailProvider() === "resend") {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": m.id },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: m.to, subject: m.subject, html: m.html, reply_to: m.replyTo || undefined }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`Resend ${r.status} : ${(await r.text()).slice(0, 200)}`);
    return;
  }
  const { default: nodemailer } = await import("nodemailer");
  await nodemailer.createTransport({
    service: "gmail", auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, "") },
  }).sendMail({ from: { name: m.salon, address: process.env.GMAIL_USER! }, to: m.to, subject: m.subject, html: m.html, replyTo: m.replyTo || undefined });
}

/** Expédie la boîte d'envoi. Sans fournisseur configuré, l'e-mail est marqué « simulé » et reste consultable. */
export async function flushEmails(limit = 20) {
  const db = await getDb();
  const rows = await db.query<{ id: string; to_email: string; subject: string; html: string; salon: string; salon_email: string }>(
    `with next as (
       select id from emails
       where (status = 'queued' or (status = 'sending' and claimed_at < now() - interval '10 minutes')) and attempts < 5
       order by created_at limit $1 for update skip locked)
     update emails e set status = 'sending', claimed_at = now(), attempts = attempts + 1
     from next, salons s where e.id = next.id and s.id = e.salon_id
     returning e.id, e.to_email, e.subject, e.html, s.name salon, s.email salon_email`, [limit]);
  for (const m of rows) {
    try {
      if (!emailProvider()) {
        await db.query("update emails set status = 'simulated', sent_at = now() where id = $1", [m.id]);
        continue;
      }
      await deliver({ id: m.id, to: m.to_email, subject: m.subject, html: m.html, salon: m.salon, replyTo: m.salon_email });
      await db.query("update emails set status = 'sent', sent_at = now(), error = null where id = $1", [m.id]);
    } catch (e) {
      const error = String((e as Error).message ?? e).slice(0, 300);
      console.error("[email]", error);
      await db.query("update emails set error = $2, status = case when attempts >= 5 then 'failed' else 'queued' end where id = $1", [m.id, error]);
    }
  }
  return rows.length;
}
