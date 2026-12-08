import { Prisma } from '@prisma/client';

/**
 * Test-only fixture for FR-018 (feature 19): a credit-note redemption lands
 * as a ledger_adjustments credit fact and the obligation's one shared
 * headroom is total - legacy amount_paid - net allocations - credits -
 * waivers. These mocks answer the reads `loadLedgerObligation` /
 * `computeObligationHeadroom` make, so a spec states the obligation and the
 * credits already on it instead of an amount_paid increment.
 */
export interface LedgerObligationFixture {
  id?: string;
  studentId?: string;
  organizationId?: string;
  total: Prisma.Decimal.Value;
  amountPaid?: Prisma.Decimal.Value;
  /** Credits (applied or pending) on the obligation, including a new one. */
  credited?: Prisma.Decimal.Value;
  currency?: string | null;
  status?: string;
}

export function ledgerObligationRow(o: LedgerObligationFixture) {
  return {
    id: o.id ?? 'inv-1',
    student_id: o.studentId ?? 's1',
    total_amount: new Prisma.Decimal(o.total),
    amount_paid: new Prisma.Decimal(o.amountPaid ?? 0),
    currency: o.currency === undefined ? 'KES' : o.currency,
    status: o.status ?? 'pending',
    students: { organization_id: o.organizationId ?? 'school-1' },
  };
}

export function ledgerHeadroomMocks(o: { credited?: Prisma.Decimal.Value }) {
  const none = { _sum: { amount: null } };
  return {
    ledger_allocations: { aggregate: jest.fn(() => Promise.resolve(none)) },
    ledger_adjustments: {
      aggregate: jest.fn(({ where }: { where: { kind?: string } }) =>
        Promise.resolve(
          where.kind === 'credit' && o.credited !== undefined
            ? { _sum: { amount: new Prisma.Decimal(o.credited) } }
            : none,
        ),
      ),
      create: jest.fn(() => Promise.resolve({ id: 'adj-1' })),
    },
    finance_waivers: { aggregate: jest.fn(() => Promise.resolve(none)) },
    aid_credits: { groupBy: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn(() => Promise.resolve({})) },
  };
}
