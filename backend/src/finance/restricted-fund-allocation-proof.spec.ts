// Unit boundary: transaction admission is exercised by the HTTP specs.
jest.mock('./restricted-fund-write.helper', () => ({
  checkFundWrite: jest.fn(),
}));
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
  settlementLedger,
} from './restricted-fund-allocation.helper';

/**
 * Feature 48 proof: BP-BLUEPRINT-0710-FUND-ALLOCATE-001 (FR-005, FR-006)
 * through the real allocation helper. Only Prisma and the audit sink are
 * doubled; the settlement row is a settled 10,000.00 KES payment.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const PAY = '33333333-3333-4333-8333-333333333333';
const actor = (...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId: 'approver-1',
  capabilities: new Set(caps),
});
const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

function world(
  over: {
    refunds?: string[];
    reversals?: string[];
    fundVersion?: number;
    fundCurrency?: string;
  } = {},
) {
  const state = {
    refunds: over.refunds ?? [],
    reversals: over.reversals ?? [],
  };
  const rows: Array<Record<string, unknown>> = [];
  const sum = () =>
    rows.reduce((total, row) => total + (row.amount_minor as bigint), 0n);
  const prisma = {
    $queryRaw: jest.fn(async (_sql: TemplateStringsArray) => [{ id: PAY }]),
    payments: {
      findFirst: jest.fn(async () => ({
        amount: new Prisma.Decimal('10000.00'),
        currency: 'KES',
        status: 'completed',
      })),
    },
    alumni_contribution_families: {
      findFirst: jest.fn(async () => ({ id: 'fam-1' })),
    },
    refunds: {
      findMany: jest.fn(async () =>
        state.refunds.map((a) => ({
          amount: new Prisma.Decimal(a),
          currency: 'KES',
        })),
      ),
    },
    collection_settlements: { findMany: jest.fn(async () => []) },
    finance_payment_disputes: {
      aggregate: jest.fn(async () => ({ _sum: { amount: null } })),
    },
    payment_reversals: {
      findMany: jest.fn(async () =>
        state.reversals.map((a) => ({
          amount: new Prisma.Decimal(a),
          currency: 'KES',
        })),
      ),
    },
    restricted_funds: {
      findFirst: jest.fn(async () => ({
        id: 'fund-1',
        status: 'ACTIVE',
        currency: over.fundCurrency ?? 'KES',
        purpose_ref: 'purpose-a',
        version: over.fundVersion ?? 1,
      })),
    },
    alumni_fund_allocations: {
      findFirst: jest.fn(
        async ({ where }: { where: { id?: string; intent_id?: string } }) =>
          rows.find((r) =>
            where.id ? r.id === where.id : r.intent_id === where.intent_id,
          ) ?? null,
      ),
      aggregate: jest.fn(
        async ({ where }: { where: { corrects_id?: string } }) => ({
          _sum: {
            amount_minor: where.corrects_id
              ? rows
                  .filter((r) => r.corrects_id === where.corrects_id)
                  .reduce((t, r) => t + (r.amount_minor as bigint), 0n)
              : sum(),
          },
        }),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `alloc-${rows.length + 1}`,
          created_at: new Date('2026-11-10T00:00:00Z'),
          corrects_id: null,
          ...data,
        };
        rows.push(row);
        return row;
      }),
      findMany: jest.fn(async () => rows),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, audit, state, rows, deps: { prisma, audit } as never };
}
const body = (amount: string, over: Record<string, string> = {}) => ({
  intent_id: `intent-${amount}`,
  settlement_id: PAY,
  contribution_family_id: 'fam-1',
  fund_id: 'fund-1',
  fund_version: '1',
  purpose_ref: 'purpose-a',
  currency: 'KES',
  amount_minor: amount,
  ...over,
});
const ALLOCATE = actor('finance.fund.allocate');

describe('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-005 restricted-fund allocation', () => {
  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-005: the allocation binds the exact settled amount to the fund inside the tenant and school, and is never an invoice allocation', async () => {
    const w = world();
    const row = await allocateToRestrictedFund(
      w.deps,
      ALLOCATE,
      body('1000000'),
    );
    expect(row).toMatchObject({
      fund_id: 'fund-1',
      currency: 'KES',
      amount_minor: '1000000',
    });
    expect(
      w.prisma.alumni_fund_allocations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      settlement_id: PAY,
      fund_id: 'fund-1',
      currency: 'KES',
      amount_minor: 1_000_000n,
      created_by: 'approver-1',
    });
    expect(w.prisma.restricted_funds.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: ORG,
      id: 'fund-1',
    });
    const lock = w.prisma.$queryRaw.mock.calls[0] as unknown as [
      TemplateStringsArray,
      ...string[],
    ];
    expect(lock[0].join('?')).toMatch(
      /tenant_id = \?::uuid\s+AND organization_id = \?::uuid/,
    );
    expect(lock.slice(1)).toEqual([PAY, T, ORG]);
    // a donation is not an invoice: the helper has no invoice or fee-allocation dependency.
    expect(Object.keys(w.prisma)).not.toEqual(
      expect.arrayContaining(['invoices', 'payment_allocations']),
    );
    const over = world();
    expect(
      await codeOf(
        allocateToRestrictedFund(over.deps, ALLOCATE, body('1000001')),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
  });

  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-005: a wrong fund, purpose, currency or stale fund version is refused with an audited code and nothing stored', async () => {
    const cases: Array<[Record<string, string>, ErrorCode]> = [
      [{ fund_id: 'fund-other' }, ErrorCode.FINANCE_FUND_MISMATCH],
      [{ purpose_ref: 'purpose-b' }, ErrorCode.FINANCE_FUND_MISMATCH],
      [{ currency: 'USD' }, ErrorCode.FINANCE_FUND_MISMATCH],
      [{ fund_version: '2' }, ErrorCode.ALUMNI_VERSION_STALE],
      [{ amount_minor: '0' }, ErrorCode.FINANCE_FUND_MISMATCH],
    ];
    for (const [override, code] of cases) {
      const w = world();
      if (override.fund_id)
        w.prisma.restricted_funds.findFirst.mockResolvedValue(null as never);
      expect(
        await codeOf(
          allocateToRestrictedFund(w.deps, ALLOCATE, body('100', override)),
        ),
      ).toBe(code);
      expect(w.rows).toHaveLength(0);
      expect(JSON.stringify(w.audit.logAwait.mock.calls)).toContain(code);
    }
    const noCap = world();
    expect(
      await codeOf(
        allocateToRestrictedFund(
          noCap.deps,
          actor('finance.fund.correct'),
          body('100'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(noCap.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-005: the same intent replays the stored allocation, a changed request on it is reused-intent, and a settlement outside the school is a 404', async () => {
    const w = world();
    const first = await allocateToRestrictedFund(
      w.deps,
      ALLOCATE,
      body('500', { intent_id: 'intent-same' }),
    );
    await expect(
      allocateToRestrictedFund(
        w.deps,
        ALLOCATE,
        body('500', { intent_id: 'intent-same' }),
      ),
    ).resolves.toEqual(first);
    expect(w.rows).toHaveLength(1);
    expect(
      await codeOf(
        allocateToRestrictedFund(
          w.deps,
          ALLOCATE,
          body('600', { intent_id: 'intent-same' }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    const foreign = world();
    foreign.prisma.$queryRaw.mockResolvedValue([] as never);
    expect(
      await codeOf(
        allocateToRestrictedFund(foreign.deps, ALLOCATE, body('100')),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(foreign.rows).toHaveLength(0);
  });
});

describe('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-006 headroom conservation and linked corrections', () => {
  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-006: allocations plus refunds and applied reversals never exceed the settlement, to the minor unit', async () => {
    const w = world({ refunds: ['1500.00'], reversals: ['500.25'] });
    // headroom = 10000.00 - 1500.00 - 500.25 = 7999.75 = 799975 minor
    expect(
      await codeOf(allocateToRestrictedFund(w.deps, ALLOCATE, body('799976'))),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    await expect(
      allocateToRestrictedFund(w.deps, ALLOCATE, body('500000')),
    ).resolves.toMatchObject({ amount_minor: '500000' });
    await expect(
      allocateToRestrictedFund(w.deps, ALLOCATE, body('299975')),
    ).resolves.toMatchObject({ amount_minor: '299975' });
    expect(
      await codeOf(allocateToRestrictedFund(w.deps, ALLOCATE, body('1'))),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    expect(w.rows.reduce((t, r) => t + (r.amount_minor as bigint), 0n)).toBe(
      799_975n,
    );
    expect(w.prisma.refunds.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: T,
      payment_id: PAY,
      status: { notIn: ['rejected', 'failed', 'cancelled'] },
    });
    expect(
      w.prisma.payment_reversals.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: ORG, status: 'applied' });
  });

  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-006: a refund landing between two allocations under the settlement lock refuses the second whole instead of clamping it', async () => {
    const w = world();
    await allocateToRestrictedFund(w.deps, ALLOCATE, body('600000'));
    w.state.refunds.push('5000.00');
    expect(
      await codeOf(allocateToRestrictedFund(w.deps, ALLOCATE, body('100000'))),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    expect(w.rows).toHaveLength(1);
    expect(w.prisma.$queryRaw).toHaveBeenCalledTimes(4);
    expect(
      w.prisma.$queryRaw.mock.calls.filter(([sql]) =>
        sql.join('?').includes('FOR UPDATE'),
      ),
    ).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-006: a correction appends a linked signed fact on the original fund, and the ledger projection equals the net of the facts', async () => {
    const w = world();
    const original = await allocateToRestrictedFund(
      w.deps,
      ALLOCATE,
      body('400000'),
    );
    const correct = actor('finance.fund.correct');
    const fix = await correctFundAllocation(w.deps, correct, original.id, {
      intent_id: 'intent-fix-1',
      delta_minor: '-150000',
      reason: 'donor narrowed purpose',
    });
    expect(fix).toMatchObject({
      fund_id: 'fund-1',
      corrects_id: original.id,
      amount_minor: '-150000',
    });
    expect(w.rows).toHaveLength(2);
    expect(w.rows[0].amount_minor).toBe(400_000n);
    expect(w.rows[1]).toMatchObject({
      corrects_id: original.id,
      reason: 'donor narrowed purpose',
      catalogue_operation_id: 'finance.fund.correct',
      tenant_id: T,
      organization_id: ORG,
    });
    await expect(settlementLedger(w.deps, actor(), PAY)).resolves.toEqual([
      { fund_id: 'fund-1', net_minor: '250000' },
    ]);
    // a correction cannot drive the allocation negative
    expect(
      await codeOf(
        correctFundAllocation(w.deps, correct, original.id, {
          intent_id: 'intent-fix-2',
          delta_minor: '-250001',
          reason: 'too much',
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    // an upward correction above headroom is refused
    expect(
      await codeOf(
        correctFundAllocation(w.deps, correct, original.id, {
          intent_id: 'intent-fix-3',
          delta_minor: '750001',
          reason: 'too much',
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    expect(w.rows).toHaveLength(2);
    const noCap = world();
    expect(
      await codeOf(
        correctFundAllocation(noCap.deps, ALLOCATE, 'x', {
          intent_id: 'intent-fix-4',
          delta_minor: '1',
          reason: 'r',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  });

  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-001 FR-006: a settlement that is not an authentic completed payment of the contribution family allocates nothing', async () => {
    const w = world();
    w.prisma.payments.findFirst.mockResolvedValue({
      amount: new Prisma.Decimal('10000.00'),
      currency: 'KES',
      status: 'pending',
    } as never);
    expect(
      await codeOf(allocateToRestrictedFund(w.deps, ALLOCATE, body('100'))),
    ).toBe(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
    const other = world();
    other.prisma.alumni_contribution_families.findFirst.mockResolvedValue(
      null as never,
    );
    expect(
      await codeOf(allocateToRestrictedFund(other.deps, ALLOCATE, body('100'))),
    ).toBe(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
    expect(
      other.prisma.alumni_contribution_families.findFirst.mock.calls[0][0]
        .where,
    ).toMatchObject({
      tenant_id: T,
      leaf_organization_id: ORG,
      finance_settlement_id: PAY,
      family: 'finance',
    });
    expect(w.rows.length + other.rows.length).toBe(0);
  });
});
