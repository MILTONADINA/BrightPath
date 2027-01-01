/**
 * Feature 48 FR-005: settlement headroom is counted in the minor digits of the
 * finance ledger's currency table, so the number a person asks for and the
 * number the allocation ledger holds mean the same amount.
 */
jest.mock('./restricted-fund-write.helper', () => ({
  checkFundWrite: jest.fn(),
}));
import { Prisma } from '@prisma/client';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { allocateToRestrictedFund } from './restricted-fund-allocation.helper';

const ORG = '22222222-2222-4222-8222-222222222222';
const PAY = '33333333-3333-4333-8333-333333333333';
const actor = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  organizationId: ORG,
  userId: 'allocator-1',
  capabilities: new Set<AlumniOecCapability>(['finance.fund.allocate']),
};

function world(currency: string, settled: string, refunded?: string) {
  const rows: Array<Record<string, unknown>> = [];
  const money = (amount: string) => ({
    amount: new Prisma.Decimal(amount),
    currency,
  });
  const prisma = {
    $queryRaw: jest.fn(async () => [{ id: PAY }]),
    payments: {
      findFirst: jest.fn(async () => ({
        ...money(settled),
        status: 'completed',
      })),
    },
    alumni_contribution_families: {
      findFirst: jest.fn(async () => ({ id: 'fam-1' })),
    },
    refunds: {
      findMany: jest.fn(async () => (refunded ? [money(refunded)] : [])),
    },
    collection_settlements: { findMany: jest.fn(async () => []) },
    finance_payment_disputes: {
      aggregate: jest.fn(async () => ({ _sum: { amount: null } })),
    },
    payment_reversals: { findMany: jest.fn(async () => []) },
    restricted_funds: {
      findFirst: jest.fn(async () => ({
        id: 'fund-1',
        status: 'ACTIVE',
        currency,
        purpose_ref: 'purpose-a',
        version: 1,
      })),
    },
    alumni_fund_allocations: {
      findFirst: jest.fn(async () => null),
      aggregate: jest.fn(async () => ({ _sum: { amount_minor: null } })),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: 'alloc-1',
          created_at: new Date('2026-12-31T00:00:00Z'),
          corrects_id: null,
          ...data,
        };
        rows.push(row);
        return row;
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { rows, deps: { prisma, audit } as never };
}

const ask = (currency: string, amountMinor: string) => ({
  intent_id: 'intent-0001',
  settlement_id: PAY,
  contribution_family_id: 'fam-1',
  fund_id: 'fund-1',
  fund_version: '1',
  purpose_ref: 'purpose-a',
  currency,
  amount_minor: amountMinor,
});

/** currency, settled payment, that payment as minor units, one unit more. */
const CASES = [
  ['MGA', '2500.50', '250050', '250051'],
  ['SOS', '2500.50', '250050', '250051'],
  ['UGX', '2500.00', '2500', '2501'],
] as const;

describe('FR-005 allocation minor digits come from the ledger table', () => {
  it.each(CASES)(
    '%s: the whole settlement is allocated as the same number',
    async (currency, settled, minor) => {
      const w = world(currency, settled);
      await expect(
        allocateToRestrictedFund(w.deps, actor, ask(currency, minor)),
      ).resolves.toMatchObject({ currency, amount_minor: minor });
      expect(w.rows[0].amount_minor).toBe(BigInt(minor));
    },
  );

  it.each(CASES)(
    '%s: one minor unit more than was settled is refused',
    async (currency, settled, _minor, over) => {
      const w = world(currency, settled);
      await expect(
        allocateToRestrictedFund(w.deps, actor, ask(currency, over)),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED },
      });
      expect(w.rows).toEqual([]);
    },
  );

  it('takes a refund off in the same digits (UGX)', async () => {
    const w = world('UGX', '2500.00', '500.00');
    await expect(
      allocateToRestrictedFund(w.deps, actor, ask('UGX', '2001')),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED },
    });
    await expect(
      allocateToRestrictedFund(w.deps, actor, ask('UGX', '2000')),
    ).resolves.toMatchObject({ amount_minor: '2000' });
  });

  it('refuses TND: a settlement cannot store its third decimal (SL-4)', async () => {
    const w = world('TND', '2500.50');
    await expect(
      allocateToRestrictedFund(w.deps, actor, ask('TND', '2500500')),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE },
    });
    expect(w.rows).toEqual([]);
  });

  it('refuses a settlement in a currency the table does not list', async () => {
    const w = world('XXX', '2500.00');
    await expect(
      allocateToRestrictedFund(w.deps, actor, ask('XXX', '1')),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC },
    });
    expect(w.rows).toEqual([]);
  });
});
