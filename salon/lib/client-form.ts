import { z } from "zod";
import { email, phone, required, text } from "./api";

export const ClientBody = z.object({
  first_name: required("Prénom", 60), last_name: text(60).default(""), phone: z.union([z.literal(""), phone]).default(""),
  email: z.union([z.literal("").transform(() => null), email]).nullable().default(null), notes: text(4000).default(""),
});
