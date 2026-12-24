import { publicRoute } from "@/lib/api";
import { getByToken } from "@/lib/bookings";
import { AppError } from "@/lib/errors";

const stamp = (d: string | Date) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, "");
const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

export const GET = publicRoute(async ({ params, db, salon }) => {
  const a = await getByToken(db, params.token);
  if (!a) throw new AppError(404, "Rendez-vous introuvable.");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Salon//Reservation//FR", "BEGIN:VEVENT", `UID:${a.id}`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(a.starts_at)}`, `DTEND:${stamp(a.ends_at)}`, `SUMMARY:${esc(`${salon.name} : ${a.service_name}`)}`, `LOCATION:${esc(`${salon.address}, ${salon.postal_code} ${salon.city}`)}`,
    `STATUS:${a.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR", ""];
  return new Response(lines.join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="rendez-vous.ics"', "Cache-Control": "no-store" } });
});
