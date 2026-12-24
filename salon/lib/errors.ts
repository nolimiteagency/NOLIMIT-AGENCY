export class AppError extends Error {
  constructor(public status: number, message: string, public code = "error") {
    super(message);
  }
}

/** Traduit les refus de la base en messages compréhensibles. */
export function fromDatabase(e: unknown): AppError | null {
  const code = (e as { code?: string } | null)?.code;
  if (code === "23P01") return new AppError(409, "Ce créneau est déjà pris par un autre rendez-vous (battement compris).", "slot_taken");
  if (code === "BLK01") return new AppError(409, "Ce créneau est bloqué dans le planning.", "slot_blocked");
  if (code === "BLK02") return new AppError(409, "Un rendez-vous existe déjà sur cette plage. Déplacez-le ou annulez-le avant de la bloquer.", "slot_taken");
  if (code === "40P01" || code === "40001") return new AppError(409, "Le planning vient de changer. Réessayez.", "retry");
  return null;
}
