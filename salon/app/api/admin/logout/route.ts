import { publicRoute } from "@/lib/api";
import { logout } from "@/lib/auth";

export const POST = publicRoute(async () => { await logout(); });
