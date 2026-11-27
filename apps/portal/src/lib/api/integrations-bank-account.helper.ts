/**
 * Bank-account selection helper for the integrations API layer.
 *
 * Extracted from `integrations.ts` to keep that module under the 300-line cap.
 */

/** Read shape of an item in `GET /finance/bank-accounts` (backend
 *  FinanceBankAccountsService.toDto). */
export interface BankAccountListItem {
  id: string;
  tenant_id?: string;
  account_name?: string | null;
  account_number?: string | null;
  bank_name?: string | null;
  bank_code?: string | null;
  swift_code?: string | null;
  currency: string;
  is_primary?: boolean | null;
  created_at?: string | null;
}

/**
 * Pick the row the PAYER is actually told to transfer into. The parent/student
 * dialog reads `GET /finance/bank-transfer/accounts`, which the backend orders
 * `is_primary DESC, created_at ASC` and then takes `[0]`. If the admin form
 * picked a different row (e.g. the newest primary), an administrator would edit
 * one account while parents kept receiving the other one's details. Mirror the
 * server ordering exactly. Rows with no parseable created_at sort last,
 * preserving list order among themselves.
 */
export function selectPayerFacingAccount(accounts: BankAccountListItem[]): BankAccountListItem {
  const createdAt = (a: BankAccountListItem): number => {
    const parsed = a.created_at ? Date.parse(a.created_at) : Number.NaN;
    return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
  };
  return [...accounts].sort((a, b) => {
    const primaryRank = (a.is_primary ? 0 : 1) - (b.is_primary ? 0 : 1);
    return primaryRank !== 0 ? primaryRank : createdAt(a) - createdAt(b);
  })[0];
}
