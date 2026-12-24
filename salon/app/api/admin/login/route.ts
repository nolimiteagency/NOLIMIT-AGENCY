import { z } from "zod";
import { clientIp, publicRoute } from "@/lib/api";
import { login } from "@/lib/auth";

export const POST = publicRoute(async ({ req }) => {
  const b = z.object({ email: z.string().trim().min(1, "Saisissez votre e-mail.").max(200), password: z.string().min(1, "Saisissez votre mot de passe.").max(200) }).parse(await req.json());
  await login(b.email, b.password, clientIp(req));
});
