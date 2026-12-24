import type { Metadata } from "next";
import { Showcase } from "@/components/admin/showcase";
import { adminContext } from "@/lib/admin-page";
import { listPhotos, listReviews } from "@/lib/salon";

export const metadata: Metadata = { title: "Photos et avis" };

export default async function Page() {
  const { db, salon } = await adminContext();
  return <Showcase photos={await listPhotos(db, salon.id)} reviews={await listReviews(db, salon.id)} />;
}
