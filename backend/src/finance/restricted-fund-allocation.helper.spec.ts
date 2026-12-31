import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
  settlementLedger,
} from './restricted-fund-allocation.helper';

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

function makeDeps(state: {
  allocatedMinor: bigint;
  refunds: string[];
  currency?: string;
}) {
  const created: unknown[] = [];
  const prisma = {
    $queryRaw: jest.fn(async () => [{ id: PAY }]),
    payments: {
      findFirst: jest.fn(async () => ({
        amount: new Prisma.Decimal('10000.00'),
        currency: state.currency ?? 'KES',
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
    payment_reversals: { findMany: jest.fn(async () => []) },
    restricted_funds: {
      findFirst: jest.fn(async () => ({
        id: 'fund-1',
        status: 'ACTIVE',
        currency: 'KES',
        purpose_ref: 'purpose-a',
        version: 1,
      })),
    },
    alumni_fund_allocations: {
      findFirst: jest.fn(async () => null),
      aggregate: jest.fn(async () => ({
        _sum: { amount_minor: state.allocatedMinor },
      })),
      create: jest.fn(async ({ data }) => {
        const row = {
          id: `alloc-${created.length + 1}`,
          created_at: new Date('2026-11-10T00:00:00Z'),
          corrects_id: null,
          ...data,
        };
        created.push(row);
        state.allocatedMinor += data.amount_minor as bigint;
        return row;
      }),
      findMany: jest.fn(async () => created),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, audit, created, deps: { prisma, audit } as never };
}

const body = (amount: string, over = {}) => ({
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

describe('feature 48 restricted-fund allocation', () => {
  it('FR-005 US-48.3 binds an exact settled amount and currency to the approved fund under a settlement lock', async () => {
    const { prisma, deps } = makeDeps({ allocatedMinor: 0n, refunds: [] });
    const row = await allocateToRestrictedFund(
      deps,
      actor('finance.fund.allocate'),
      body('600000'),
    );
    expect(row).toMatchObject({
      fund_id: 'fund-1',
      currency: 'KES',
      amount_minor: '600000',
      corrects_id: null,
    });
    const lockSql = (
      prisma.$queryRaw.mock.calls[0] as unknown as [TemplateStringsArray]
    )[0].join('?');
    expect(lockSql).toContain('FOR UPDATE');
    expect(lockSql).toContain('organization_id');
    expect(
      prisma.alumni_fund_allocations.create.mock.calls[0][0].data
        .catalogue_operation_id,
    ).toBe('finance.fund.allocate');
  });

  it('J175-e holds a share lock on the fund while the allocation is written', async () => {
    const { prisma, deps } = makeDeps({ allocatedMinor: 0n, refunds: [] });
    await allocateToRestrictedFund(
      deps,
      actor('finance.fund.allocate'),
      body('600000'),
    );
    const statements = prisma.$queryRaw.mock.calls.map((call) =>
      (call as unknown as [TemplateStringsArray])[0].join('?'),
    );
    expect(statements).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /restricted_funds[\s\S]*organization_id[\s\S]*FOR SHARE/,
        ),
      ]),
    );
  });

  it('FR-005 a wrong fund currency or purpose, or a missing capability, is refused with nothing stored', async () => {
    const { prisma, deps } = makeDeps({ allocatedMinor: 0n, refunds: [] });
    expect(
      await codeOf(
        allocateToRestrictedFund(
          deps,
          actor('finance.fund.allocate'),
          body('100', { currency: 'UGX' }),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      await codeOf(
        allocateToRestrictedFund(
          deps,
          actor('finance.fund.allocate'),
          body('100', { purpose_ref: 'other' }),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      await codeOf(
        allocateToRestrictedFund(
          deps,
          actor('finance.fund.correct'),
          body('100'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(prisma.alumni_fund_allocations.create).not.toHaveBeenCalled();
  });

  it('FR-006 US-48.3 a refund that landed first under the same lock shrinks headroom; the excess is refused, not clamped', async () => {
    const { prisma, deps } = makeDeps({
      allocatedMinor: 500_000n,
      refunds: ['4000.00'],
    });
    expect(
      await codeOf(
        allocateToRestrictedFund(
          deps,
          actor('finance.fund.allocate'),
          body('200000'),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    expect(prisma.alumni_fund_allocations.create).not.toHaveBeenCalled();
    await expect(
      allocateToRestrictedFund(
        deps,
        actor('finance.fund.allocate'),
        body('100000'),
      ),
    ).resolves.toMatchObject({ amount_minor: '100000' });
  });

  it('FR-006 a correction appends a linked fact on the original fund and the ledger projection is shared', async () => {
    const { prisma, deps, created } = makeDeps({
      allocatedMinor: 0n,
      refunds: [],
    });
    const original = await allocateToRestrictedFund(
      deps,
      actor('finance.fund.allocate'),
      body('300000'),
    );
    prisma.alumni_fund_allocations.findFirst.mockImplementation((async ({
      where,
    }: {
      where: { id?: string };
    }) => (where.id === original.id ? created[0] : null)) as never);
    prisma.alumni_fund_allocations.aggregate
      .mockResolvedValueOnce({ _sum: { amount_minor: 300_000n } } as never)
      .mockResolvedValueOnce({ _sum: { amount_minor: null } } as never);
    const correction = await correctFundAllocation(
      deps,
      actor('finance.fund.correct'),
      original.id,
      {
        intent_id: 'intent-corr-1',
        delta_minor: '-100000',
        reason: 'Donor restricted only part',
      },
    );
    expect(correction).toMatchObject({
      fund_id: 'fund-1',
      corrects_id: original.id,
      amount_minor: '-100000',
    });
    await expect(settlementLedger(deps, actor(), PAY)).resolves.toEqual([
      { fund_id: 'fund-1', net_minor: '200000' },
    ]);
  });

  it('FR-006 a non-authentic or different-currency settlement is refused', async () => {
    const { prisma, deps } = makeDeps({
      allocatedMinor: 0n,
      refunds: [],
      currency: 'USD',
    });
    expect(
      await codeOf(
        allocateToRestrictedFund(
          deps,
          actor('finance.fund.allocate'),
          body('100'),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    prisma.alumni_contribution_families.findFirst.mockResolvedValue(
      null as never,
    );
    expect(
      await codeOf(
        allocateToRestrictedFund(
          deps,
          actor('finance.fund.allocate'),
          body('100', { intent_id: 'intent-x2' }),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
  });
});
