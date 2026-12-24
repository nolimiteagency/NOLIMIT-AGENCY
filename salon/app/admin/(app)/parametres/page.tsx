import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings";
import { adminContext } from "@/lib/admin-page";
import { listOpeningHours } from "@/lib/salon";

export const metadata: Metadata = { title: "Paramètres" };

export default async function Page() {
  const { db, salon } = await adminContext(), hours = await listOpeningHours(db, salon.id);
  const { id: _id, timezone: _tz, ...rest } = salon;
  return <SettingsForm initial={{ ...rest, hours: Array.from({ length: 7 }, (_, i) => hours.find((h) => h.weekday === i + 1) ?? { weekday: i + 1, is_open: false, opens: "09:00", closes: "18:00" }) }} />;
}
