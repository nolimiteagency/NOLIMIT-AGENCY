import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80dvh] max-w-xl flex-col items-start justify-center gap-6 px-5">
      <h1 className="text-4xl">Cette page n'existe pas</h1>
      <p className="text-ash">Le lien est peut-être incomplet. S'il vient d'un e-mail, copiez l'adresse entière.</p>
      <ButtonLink href="/">Revenir à l'accueil</ButtonLink>
    </main>
  );
}
