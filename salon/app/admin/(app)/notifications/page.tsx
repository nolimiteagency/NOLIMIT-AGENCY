import type { Metadata } from "next";
import { Emails } from "@/components/admin/emails";
import { adminContext } from "@/lib/admin-page";
import { EMAIL_LABELS, emailProvider, type EmailKind } from "@/lib/emails";

export const metadata: Metadata = { title: "E-mails envoyés" };

export default async function Page() {
  const { db, salon } = await adminContext();
  const rows = await db.query<{ id: string; kind: EmailKind; to_email: string; subject: string; status: string; error: string | null; created_at: string }>(
    "select id, kind, to_email, subject, status, error, created_at from emails where salon_id = $1 order by created_at desc, id limit 100", [salon.id]);
  return <Emails rows={rows.map((r) => ({ ...r, label: EMAIL_LABELS[r.kind] ?? r.kind }))} live={!!emailProvider()} tz={salon.timezone} reminder={salon.reminder_hours} />;
}
