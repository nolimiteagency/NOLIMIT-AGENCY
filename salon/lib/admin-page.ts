import { redirect } from "next/navigation";
import { currentAdmin } from "./auth";
import { getDb } from "./db";
import { getSalon } from "./salon";

/** À appeler dans chaque page privée : un layout seul ne protège pas une navigation partielle. */
export async function adminContext() {
  const db = await getDb(), admin = await currentAdmin(), salon = await getSalon(db);
  if (!admin || admin.salon_id !== salon.id) redirect("/admin/connexion");
  return { db, admin, salon };
}
