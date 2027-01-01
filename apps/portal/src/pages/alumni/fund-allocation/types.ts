// Inputs the fund-allocation dialog renders. The caller supplies the values it
// read; when it holds none the dialog says so instead of inventing data.

export interface FundAllocationSettlement {
  id: string;
  contributionFamilyId: string;
  /** Exact settled amount in minor units (string; never a JS number). */
  settledMinor: string;
  /** Unallocated amount at the time of the read; the server decides again. */
  remainingMinor?: string | null;
  currency: string;
}

export interface FundAllocationFundOption {
  id: string;
  label: string;
  /** Fund version the approver sees; sent back so stale authority is denied. */
  version: string;
  purposeRef: string;
  purposeLabel: string;
  currency: string;
}

export interface FundAllocationTarget {
  id: string;
  fundId: string;
  amountMinor: string;
  currency: string;
}

export const FUND_ALLOCATION_CODE_MESSAGES: Record<string, string> = {
  'SECURITY.STEP_UP.REQUIRED': 'Confirm your second factor, then send it again. Nothing was saved.',
  'FINANCE.FUND.HEADROOM_EXCEEDED':
    'Another allocation or refund changed the headroom on this settlement. Nothing was saved.',
  'ALUMNI.VERSION.STALE': 'The fund changed after you opened it. Reload the fund and decide again. Nothing was saved.',
  'ALUMNI.INTENT.REUSED': 'This request id was already used with different details. Nothing new was saved.',
  'FINANCE.FUND.MISMATCH':
    'The fund, purpose or currency does not match this settlement. Choose the approved restricted fund. Nothing was saved.',
  'FINANCE.AMOUNT.NOT_REPRESENTABLE':
    'Amounts in TND or LYD cannot be allocated yet, because settlements are stored with two decimals. Nothing was saved.',
  'FINANCE.SETTLEMENT.NOT_AUTHENTIC':
    'This settlement is not an authentic settled payment in this currency, so it cannot be allocated. Nothing was saved.',
};
