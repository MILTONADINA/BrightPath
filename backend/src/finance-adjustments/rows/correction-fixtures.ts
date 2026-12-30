import {
  prismaMock,
  PAYER,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  STUDENT,
  TENANT,
  INTENT,
  CORRECTION,
} from './row-fixtures';

export function lockedSource(amount = 150000n) {
  return [
    {
      id: SETTLEMENT,
      amount_minor: amount,
      currency: 'KES',
      payer_ref: PAYER,
      student_id: STUDENT,
    },
  ];
}

export function correctionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: CORRECTION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    source_kind: 'settlement',
    source_id: SETTLEMENT,
    prior_correction_id: null,
    kind: 'refund',
    amount_minor: 10000n,
    currency: 'KES',
    base_version: 0,
    reason: 'overpaid',
    evidence_ref: 'ev-1',
    destination_ref: 'dest-1',
    payer_ref: PAYER,
    student_id: STUDENT,
    prepared_by: PREPARER,
    intent_id: INTENT,
    request_digest: 'x',
    created_at: new Date(),
    decision: null,
    ...overrides,
  };
}

export function prepareDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    source_id: SETTLEMENT,
    kind: 'refund' as const,
    amount: '100.00',
    currency: 'KES',
    base_version: 0,
    reason: 'overpaid',
    evidence_ref: 'ev-1',
    destination_ref: 'dest-1',
    ...overrides,
  };
}

/**
 * The `$queryRaw` call that row-locks the source settlement (the tenant
 * finance writer lock is taken before it, as a separate statement).
 */
export function settlementLockCall(prisma: {
  $queryRaw: jest.Mock;
}): unknown[] {
  const calls = prisma.$queryRaw.mock.calls as unknown[][];
  const call = calls.find(
    (c) =>
      Array.isArray(c[0]) &&
      (c[0] as string[]).join('?').includes('ledger_settlements'),
  );
  if (!Array.isArray(call)) {
    throw new Error('the source settlement was never row-locked');
  }
  return call;
}

/** Prisma double with a lockable source and N approved corrections of `each`. */
export function correctionPrisma(approved: bigint[] = [], amount = 150000n) {
  const prisma = prismaMock();
  prisma.$queryRaw.mockResolvedValue(lockedSource(amount));
  prisma.ledger_corrections.aggregate.mockResolvedValue(
    approvedAggregate(approved),
  );
  return prisma;
}

/** The database aggregate of the given approved correction amounts. */
export function approvedAggregate(approved: bigint[]) {
  return {
    _count: { _all: approved.length },
    _sum: {
      amount_minor: approved.length
        ? approved.reduce((acc, a) => acc + a, 0n)
        : null,
    },
  };
}
