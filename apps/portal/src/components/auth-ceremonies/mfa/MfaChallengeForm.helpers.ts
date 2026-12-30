/** Accepts pasted or typed text; keeps digits only, at most six. */
export function normaliseTotpCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}
