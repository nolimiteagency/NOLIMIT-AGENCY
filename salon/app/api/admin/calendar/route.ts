import { z } from "zod";
import { adminRoute, dayField } from "@/lib/api";
import { loadCalendar } from "@/lib/calendar";
import { AppError } from "@/lib/errors";
import { addDays } from "@/lib/time";

export const GET = adminRoute(async ({ req, db, salon }) => {
  const p = z.object({ from: dayField, to: dayField }).parse(Object.fromEntries(new URL(req.url).searchParams));
  if (p.to < p.from || p.to > addDays(p.from, 62)) throw new AppError(422, "Période invalide.");
  return loadCalendar(db, salon, p.from, p.to);
});
