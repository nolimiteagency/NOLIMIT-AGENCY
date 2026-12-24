import { z } from "zod";
import { adminRoute } from "@/lib/api";
import { changePassword } from "@/lib/auth";

export const POST = adminRoute(async ({ req, admin }) => {
  const b = z.object({ current: z.string().max(200), next: z.string().min(12, "12 caractères minimum.").max(200) }).parse(await req.json());
  await changePassword(admin, b.current, b.next);
});
