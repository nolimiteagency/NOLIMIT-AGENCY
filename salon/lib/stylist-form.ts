import { z } from "zod";
import { imageUrl, required, text } from "./api";

export const StylistBody = z.object({
  name: required("Nom", 80), role: text(80).default(""), bio: text(300).default(""), photo_url: imageUrl.default(null), active: z.boolean().default(true),
});
