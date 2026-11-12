/**
 * FR-030 (BP-GLOBAL-AC-013): the PENDING global-acceptance cells of every
 * feature-19 row, transcribed from features/feature-19-finance-collection.md
 * ("Global acceptance applicability"). A PENDING cell is an open
 * owner/reviewer disposition: it blocks activation of its row and is never
 * read as satisfied. Changing a cell here requires the LB-06 review record.
 */
export type GlobalAcceptanceCell =
  | 'BP_GLOBAL_AC_001'
  | 'BP_GLOBAL_AC_002'
  | 'BP_GLOBAL_AC_003'
  | 'BP_GLOBAL_AC_004'
  | 'BP_GLOBAL_AC_005'
  | 'BP_GLOBAL_AC_006'
  | 'BP_GLOBAL_AC_007'
  | 'BP_GLOBAL_AC_008'
  | 'BP_GLOBAL_AC_009'
  | 'BP_GLOBAL_AC_010'
  | 'BP_GLOBAL_AC_011'
  | 'BP_GLOBAL_AC_012'
  | 'BP_GLOBAL_AC_013';

const range = (from: number, to: number): GlobalAcceptanceCell[] =>
  Array.from(
    { length: to - from + 1 },
    (_, i) =>
      `BP_GLOBAL_AC_${String(from + i).padStart(3, '0')}` as GlobalAcceptanceCell,
  );

const AC_005_ONLY: GlobalAcceptanceCell[] = ['BP_GLOBAL_AC_005'];
const CALLBACK_PENDING: GlobalAcceptanceCell[] = [
  'BP_GLOBAL_AC_005',
  'BP_GLOBAL_AC_008',
  'BP_GLOBAL_AC_009',
];
const UNLISTED_PENDING = range(1, 12);

export const FINANCE_COLLECTION_PENDING_CELLS: Readonly<
  Record<string, readonly GlobalAcceptanceCell[]>
> = Object.freeze({
  'BP-FEE-ITEM-001': AC_005_ONLY,
  'BP-INVOICE-ISSUE-001': AC_005_ONLY,
  'BP-PAYMENT-ALLOCATE-001': AC_005_ONLY,
  'BP-INVOICE-CREDIT-001': AC_005_ONLY,
  'BP-PAYMENT-REFUND-001': AC_005_ONLY,
  'BP-PAYMENT-REVERSAL-001': AC_005_ONLY,
  'BP-PAYMENT-INITIATE-001': AC_005_ONLY,
  'BP-PAYMENT-DISPUTE-001': AC_005_ONLY,
  'BP-PAYMENT-CALLBACK-001': CALLBACK_PENDING,
  'BP-PAYMENT-RECONCILE-001': CALLBACK_PENDING,
  'BP-FEE-POLICY-DRAFT-001': UNLISTED_PENDING,
  'BP-FEE-POLICY-PUBLISH-001': UNLISTED_PENDING,
  'BP-INVOICE-WAIVER-001': UNLISTED_PENDING,
  'BP-PAYMENT-SETTLE-001': UNLISTED_PENDING,
  'BP-FINANCE-DUE-POLICY-001': UNLISTED_PENDING,
  'BP-PAYMENT-ACCESSIBLE-UX-001': UNLISTED_PENDING,
});

/**
 * A row may be activated only when it is a known feature-19 row and none of
 * its global-acceptance cells is still PENDING. Unknown rows fail closed.
 */
export function financeCollectionRowActivatable(
  requirementId: string,
): boolean {
  const pending = FINANCE_COLLECTION_PENDING_CELLS[requirementId];
  return Array.isArray(pending) && pending.length === 0;
}
