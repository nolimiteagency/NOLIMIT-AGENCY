"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="mx-auto flex min-h-[80dvh] max-w-xl flex-col items-start justify-center gap-6 px-5">
      <h1 className="text-4xl">La page n'a pas pu se charger</h1>
      <p className="text-ash">Vérifiez votre connexion, puis rechargez la page.</p>
      <Button onClick={() => location.reload()}>Recharger</Button>
    </main>
  );
}
