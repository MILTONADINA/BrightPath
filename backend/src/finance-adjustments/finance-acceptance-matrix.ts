/**
 * FinanceAcceptanceMatrix (FR-027, US-18.8, BP-FINANCE-VERIFICATION-001).
 *
 * Each named boundary records the spec that exercises it and the status of its
 * RED/GREEN mutation proof. A boundary without recorded mutation evidence is
 * NOT complete; `matrixComplete()` is therefore false until every row carries a
 * receipt from a real mutation run (revert guard -> watch fail -> restore ->
 * watch pass). Mocked or sandbox results are labelled and never establish live
 * settlement.
 */
export type MutationEvidence = 'PENDING' | 'RECORDED';
export type EvidenceKind = 'UNIT_MOCK' | 'REAL_POSTGRES' | 'SANDBOX';

export interface AcceptanceBoundary {
  readonly id: string;
  readonly boundary: string;
  readonly spec: string;
  readonly evidenceKind: EvidenceKind;
  readonly mutation: MutationEvidence;
  readonly receipt: string | null;
}

const row = (
  id: string,
  boundary: string,
  spec: string,
  evidenceKind: EvidenceKind = 'UNIT_MOCK',
): AcceptanceBoundary =>
  Object.freeze({
    id,
    boundary,
    spec,
    evidenceKind,
    mutation: 'PENDING' as const,
    receipt: null,
  });

export const FINANCE_ACCEPTANCE_MATRIX: readonly AcceptanceBoundary[] =
  Object.freeze([
    row(
      'FAM-01',
      'duplicate cohort / duplicate settlement intent replay',
      'US-18.1.spec.ts',
    ),
    row(
      'FAM-02',
      'wrong scope: cross-school learner, payer or obligation',
      'FR-001.spec.ts',
    ),
    row(
      'FAM-03',
      'callback forgery: manual settlement carries no provider state',
      'US-18.1.spec.ts',
    ),
    row(
      'FAM-04',
      'refund/credit/reversal race on one source headroom',
      'FR-011.spec.ts',
    ),
    row('FAM-05', 'partial paging cannot truncate a total', 'FR-022.spec.ts'),
    row('FAM-06', 'post-revocation export retrieval refused', 'FR-020.spec.ts'),
    row('FAM-07', 'decimal rounding refused, never rounded', 'FR-009.spec.ts'),
    row('FAM-08', 'multiple currencies never combined', 'FR-009.spec.ts'),
    row('FAM-09', 'stale enrollment/policy base refused', 'FR-019.spec.ts'),
    row(
      'FAM-10',
      'reused cash/bank references in separate namespaces',
      'FR-021.spec.ts',
    ),
    row(
      'FAM-11',
      'under-, over- and unallocated value stays visible',
      'FR-021.spec.ts',
    ),
    row(
      'FAM-12',
      'callback canonicalization, replay and callback-before-initiation',
      'Feature 19 (provider rows disabled)',
    ),
    row(
      'FAM-13',
      'timeout, late success and provider outage stay indeterminate',
      'Feature 19 (provider rows disabled)',
    ),
    row('FAM-14', 'dispute/reversal append-only', 'FR-010.spec.ts'),
    row(
      'FAM-15',
      'document-version reconciliation (as-of digest)',
      'FR-012.spec.ts',
    ),
    row(
      'FAM-16',
      'relationship revocation denies new capability issuance',
      'FR-020.spec.ts',
    ),
    // FR-006 is a portal boundary (no client queue/cache), proved by the portal row test.
    row(
      'FAM-17',
      'offline duplicate replay: nothing queued',
      'apps/portal/src/tests/features/feature-18/FR-006.test.ts',
    ),
  ]);

export function matrixComplete(
  matrix: readonly AcceptanceBoundary[] = FINANCE_ACCEPTANCE_MATRIX,
): boolean {
  return matrix.every((b) => b.mutation === 'RECORDED' && b.receipt !== null);
}
