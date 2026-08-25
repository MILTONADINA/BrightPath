import {
  isWholeUnitProviderAmount,
} from "../_shared/provider-whole-unit-amount.ts";

/** Daraja STK Push accepts whole KES only; never silently round ledger money. */
export function isWholeKesAmount(value: unknown): boolean {
  return isWholeUnitProviderAmount(value);
}
