/** Daraja STK Push accepts whole KES only; never silently round ledger money. */
export function isWholeKesAmount(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount > 0;
}
