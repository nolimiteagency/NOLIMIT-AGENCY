"use client";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, Input } from "@/components/ui";

export function LoginForm({ demo }: { demo: { email: string; password: string } | null }) {
  const [email, setEmail] = useState(demo?.email ?? ""), [password, setPassword] = useState(demo?.password ?? "");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return (
    <form className="mt-8 space-y-5" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError("");
      try { await api("/api/admin/login", "POST", { email, password }); location.href = "/admin"; }
      catch (x) { setError((x as Error).message); setBusy(false); }
    }}>
      {demo && <p className="bg-sandlight p-4 text-sm">Mode démonstration : les identifiants sont déjà remplis.</p>}
      <Input label="E-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Input label="Mot de passe" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p role="alert" className="bg-badbg p-4 text-bad">{error}</p>}
      <Button type="submit" busy={busy} className="w-full">Se connecter</Button>
    </form>
  );
}
