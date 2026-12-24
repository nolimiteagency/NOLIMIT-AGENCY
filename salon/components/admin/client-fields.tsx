"use client";
import { Input, Textarea } from "@/components/ui";

export const EMPTY_CLIENT = { first_name: "", last_name: "", phone: "", email: "", notes: "" };
type V = typeof EMPTY_CLIENT;

export function ClientFields({ value: f, onChange, errors }: { value: V; onChange: (v: V) => void; errors: Record<string, string> }) {
  const p = (k: keyof V) => ({ value: f[k], error: errors[k], onChange: (e: { target: { value: string } }) => onChange({ ...f, [k]: e.target.value }) });
  return (
    <div className="grid grid-cols-2 gap-4">
      <Input label="Prénom" {...p("first_name")} /><Input label="Nom" {...p("last_name")} />
      <Input label="Téléphone" type="tel" wrap="max-sm:col-span-2" {...p("phone")} /><Input label="E-mail" type="email" wrap="max-sm:col-span-2" {...p("email")} />
      <Textarea label="Notes privées" hint="Visibles uniquement par le salon." rows={5} wrap="col-span-2" placeholder="Formule de couleur, habitudes, allergies…" {...p("notes")} />
    </div>
  );
}
