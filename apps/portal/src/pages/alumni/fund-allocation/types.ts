// Inputs the fund-allocation dialog renders. There is no read route for
// settlements, funds or headroom in this release, so the caller supplies the
// values it already holds; when it holds none the dialog shows a truthful
// "not available" state instead of inventing data.

export interface FundAllocationSettlement {
  id: string;
  contributionFamilyId: string;
  /** Exact settled amount in minor units (string; never a JS number). */
  settledMinor: string;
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
  'FINANCE.FUND.HEADROOM_EXCEEDED':
    'Another allocation or refund changed the headroom on this settlement. Nothing was saved.',
  'ALUMNI.VERSION.STALE': 'The fund changed after you opened it. Reload the fund and decide again. Nothing was saved.',
  'ALUMNI.INTENT.REUSED': 'This request id was already used with different details. Nothing new was saved.',
  'FINANCE.FUND.MISMATCH':
    'The fund, purpose or currency does not match this settlement. Choose the approved restricted fund. Nothing was saved.',
  'FINANCE.SETTLEMENT.NOT_AUTHENTIC':
    'This settlement is not an authentic settled payment in this currency, so it cannot be allocated. Nothing was saved.',
};
