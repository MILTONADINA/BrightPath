// Unit boundary: transaction admission is exercised by the HTTP specs.
jest.mock('./restricted-fund-write.helper', () => ({
  checkFundWrite: jest.fn(),
}));
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { requestDigest } from '../alumni/alumni-onboarding-events-contribution.helper';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
  settlementLedger,
} from './restricted-fund-allocation.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const PAY = '33333333-3333-4333-8333-333333333333';
const actor = (cap: string) =>
  ({
    tenantId: T,
    organizationId: ORG,
    userId: 'approver-1',
    capabilities: new Set([cap]),
  }) as never;
const body = {
  intent_id: 'idem-test-1',
  settlement_id: PAY,
  contribution_family_id: 'fam-1',
  fund_id: 'fund-1',
  fund_version: '1',
  purpose_ref: 'purpose-a',
  currency: 'KES',
  amount_minor: '100',
};
const stored = (over: Record<string, unknown> = {}) => ({
  id: 'alloc-1',
  fund_id: 'fund-1',
  amount_minor: 500n,
  corrects_id: null,
  currency: 'KES',
  created_at: new Date('2026-11-10T00:00:00.000Z'),
  settlement_id: PAY,
  contribution_family_id: 'fam-1',
  fund_version: 1,
  request_digest: 'x',
  created_by: 'approver-1',
  ...over,
});

function mk(over: Record<string, unknown> = {}) {
  const alloc = {
    findFirst: jest.fn().mockResolvedValue(null),
    aggregate: jest.fn().mockResolvedValue({ _sum: { amount_minor: 0n } }),
    create: jest.fn().mockResolvedValue(stored({ id: 'alloc-new' })),
    findMany: jest.fn().mockResolvedValue([]),
  };
  const prisma: Record<string, unknown> = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: PAY }]),
    payments: {
      findFirst: jest.fn().mockResolvedValue({
        amount: new Prisma.Decimal('10000.00'),
        currency: 'KES',
        status: 'completed',
      }),
    },
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue({ id: 'fam-1' }),
    },
    refunds: { findMany: jest.fn().mockResolvedValue([]) },
    collection_settlements: { findMany: jest.fn(async () => []) },
    finance_payment_disputes: {
      aggregate: jest.fn(async () => ({ _sum: { amount: null } })),
    },
    payment_reversals: { findMany: jest.fn().mockResolvedValue([]) },
    restricted_funds: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'fund-1',
        status: 'ACTIVE',
        currency: 'KES',
        purpose_ref: 'purpose-a',
        version: 1,
      }),
    },
    alumni_fund_allocations: alloc,
    ...over,
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { prisma, alloc, audit, deps: { prisma, audit } as never };
}
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected refusal');
};

describe('restricted fund allocation edges', () => {
  it('replays a stored allocation for the same intent and digest without writing', async () => {
    const m = mk();
    m.alloc.findFirst.mockResolvedValue(
      stored({ request_digest: requestDigest(body) }),
    );
    await expect(
      allocateToRestrictedFund(m.deps, actor('finance.fund.allocate'), body),
    ).resolves.toMatchObject({
      id: 'alloc-1',
      amount_minor: '500',
      created_at: '2026-11-10T00:00:00.000Z',
    });
    expect(m.alloc.create).not.toHaveBeenCalled();
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('404s when the settlement row cannot be locked in this leaf', async () => {
    const m = mk({ $queryRaw: jest.fn().mockResolvedValue([]) });
    m.prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(m.prisma),
    );
    await expect(
      allocateToRestrictedFund(m.deps, actor('finance.fund.allocate'), body),
    ).rejects.toMatchObject({ status: 404 });
    expect(m.alloc.create).not.toHaveBeenCalled();
  });

  it('404s when the locked settlement has no payment row', async () => {
    const m = mk();
    (m.prisma.payments as { findFirst: jest.Mock }).findFirst.mockResolvedValue(
      null,
    );
    await expect(
      allocateToRestrictedFund(m.deps, actor('finance.fund.allocate'), body),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('counts payment reversals and refunds as outflow when computing headroom', async () => {
    const m = mk();
    (
      m.prisma.payment_reversals as { findMany: jest.Mock }
    ).findMany.mockResolvedValue([
      { amount: new Prisma.Decimal('9999.50'), currency: 'KES' },
    ]);
    // settled 1,000,000 minor - reversal 999,950 = 50 headroom, so 100 is refused whole
    expect(
      await codeOf(
        allocateToRestrictedFund(m.deps, actor('finance.fund.allocate'), body),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    expect(m.alloc.create).not.toHaveBeenCalled();
  });
});

describe('correctFundAllocation edges', () => {
  const corr = {
    intent_id: 'idem-test-2',
    delta_minor: '-100',
    reason: 'donor change',
  };

  it('404s an unknown or already-corrected allocation', async () => {
    const m = mk();
    await expect(
      correctFundAllocation(
        m.deps,
        actor('finance.fund.correct'),
        'alloc-9',
        corr,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('replays a stored correction for the same intent', async () => {
    const m = mk();
    m.alloc.findFirst.mockResolvedValueOnce(stored()).mockResolvedValueOnce(
      stored({
        id: 'corr-1',
        corrects_id: 'alloc-1',
        amount_minor: -100n,
        request_digest: requestDigest({ allocationId: 'alloc-1', ...corr }),
      }),
    );
    await expect(
      correctFundAllocation(
        m.deps,
        actor('finance.fund.correct'),
        'alloc-1',
        corr,
      ),
    ).resolves.toMatchObject({
      id: 'corr-1',
      corrects_id: 'alloc-1',
      amount_minor: '-100',
    });
    expect(m.alloc.create).not.toHaveBeenCalled();
  });

  it('refuses a correction against a non-authentic settlement', async () => {
    const m = mk();
    m.alloc.findFirst
      .mockResolvedValueOnce(stored())
      .mockResolvedValueOnce(null);
    (
      m.prisma.alumni_contribution_families as { findFirst: jest.Mock }
    ).findFirst.mockResolvedValue(null);
    expect(
      await codeOf(
        correctFundAllocation(
          m.deps,
          actor('finance.fund.correct'),
          'alloc-1',
          corr,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
    expect(m.alloc.create).not.toHaveBeenCalled();
  });

  it('refuses a correction that would drive the allocation negative or above headroom', async () => {
    const m = mk();
    m.alloc.findFirst
      .mockResolvedValue(null)
      .mockResolvedValueOnce(stored())
      .mockResolvedValueOnce(null);
    expect(
      await codeOf(
        correctFundAllocation(
          m.deps,
          actor('finance.fund.correct'),
          'alloc-1',
          { ...corr, delta_minor: '-501' },
        ),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(m.alloc.create).not.toHaveBeenCalled();
  });

  it('appends a signed linked correction and audits it', async () => {
    const m = mk();
    m.alloc.findFirst
      .mockResolvedValueOnce(stored())
      .mockResolvedValueOnce(null);
    m.alloc.create.mockResolvedValue(
      stored({ id: 'corr-2', corrects_id: 'alloc-1', amount_minor: -100n }),
    );
    await expect(
      correctFundAllocation(
        m.deps,
        actor('finance.fund.correct'),
        'alloc-1',
        corr,
      ),
    ).resolves.toMatchObject({ id: 'corr-2', amount_minor: '-100' });
    expect(m.alloc.create.mock.calls[0][0].data).toMatchObject({
      corrects_id: 'alloc-1',
      fund_id: 'fund-1',
      amount_minor: -100n,
      reason: 'donor change',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'fund.allocation.corrected',
        resourceId: 'corr-2',
      }),
      expect.anything(),
    );
  });
});

describe('settlementLedger', () => {
  it('404s a settlement with no allocation facts', async () => {
    const m = mk();
    await expect(
      settlementLedger(m.deps, actor('x'), PAY),
    ).rejects.toMatchObject({ status: 404 });
  });
});
