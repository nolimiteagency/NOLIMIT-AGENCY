"use client";
import { useEffect, useRef } from "react";

export class ApiError extends Error {
  constructor(message: string, public code: string, public fields: Record<string, string> = {}) { super(message); }
}

export async function api<T = any>(url: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, {
      method, signal, headers: body instanceof Blob || body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError("Connexion impossible. Vérifiez votre réseau, puis réessayez.", "network");
  }
  const data = await r.json().catch((e) => {
    // Une lecture interrompue ne doit jamais passer pour une réponse vide mais valide.
    if ((e as Error).name === "AbortError") throw e;
    if (r.ok) throw new ApiError("Réponse incomplète. Vérifiez votre réseau, puis réessayez.", "network");
    return {};
  });
  if (!r.ok) {
    if (data.code === "unauthenticated") location.href = "/admin/connexion";
    throw new ApiError(data.error ?? "Une erreur est survenue. Réessayez.", data.code ?? "error", data.fields);
  }
  return data;
}

/** Appelle `onChange` dès que le planning a changé sur le serveur (vérification toutes les 4 s, écran visible seulement). */
export function useLivePlanning(onChange: () => void) {
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });
  useEffect(() => {
    let last: string | null = null, stopped = false;
    const check = async () => {
      if (document.hidden) return;
      try {
        const { revision } = await api<{ revision: string }>("/api/public/revision");
        if (stopped) return;
        if (last !== null && revision !== last) cb.current();
        last = revision;
      } catch { /* hors ligne : on réessaie au prochain passage */ }
    };
    check();
    const t = setInterval(check, 4000);
    document.addEventListener("visibilitychange", check);
    return () => { stopped = true; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, []);
}
