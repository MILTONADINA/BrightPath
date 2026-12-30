import {
  DONATION_TOTALS_MAX_RECORDS,
  ledgerDonationTotals,
} from './alumni-donation-totals.helper';

const scope = { tenantWide: false, organizationIds: ['o1'] } as never;
const settled = (over: Record<string, unknown> = {}) => ({
  status: 'settled',
  currency: 'KES',
  amount: '10.5000',
  settled_at: new Date('2026-03-01T00:00:00Z'),
  ...over,
});
const ports = (settlement: unknown) =>
  ({
    financeSettlement: jest.fn(async () => settlement),
    financeReference: jest.fn(async () => null),
  }) as never;
const row = (n: number) => ({
  id: `f${String(n).padStart(6, '0')}`,
  finance_settlement_id: 's',
  restricted_allocation_id: null,
  mandate_id: null,
  correction_id: null,
});

function prismaWith(pages: Array<unknown[]>) {
  const findMany = jest.fn(async () => pages.shift() ?? []);
  return {
    findMany,
    prisma: {
      alumni_contribution_families: { findMany, count: jest.fn(async () => 0) },
    } as never,
  };
}

describe('ledgerDonationTotals scan bounds and verdicts', () => {
  it('an empty first page yields zero proved totals and is complete', async () => {
    const { prisma, findMany } = prismaWith([[]]);
    const out = await ledgerDonationTotals(
      prisma,
      { tenantId: 't1', scope },
      ports(settled()),
    );
    expect(out).toMatchObject({
      provedCount: 0,
      amountsByCurrency: [],
      complete: true,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          family: 'finance',
          leaf_organization_id: { in: ['o1'] },
        }),
        take: 100,
      }),
    );
  });

  it('keysets past a full page and sums exact money per currency', async () => {
    const full = Array.from({ length: 100 }, (_, i) => row(i));
    const { prisma, findMany } = prismaWith([
      full,
      [row(100), row(101), row(102)],
    ]);
    const out = await ledgerDonationTotals(
      prisma,
      { tenantId: 't1', scope },
      ports(settled()),
    );
    expect(out.provedCount).toBe(103);
    expect(out.amountsByCurrency).toEqual([
      { currency: 'KES', amount: '1081.50', count: 103 },
    ]);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[1][0]).toMatchObject({
      where: { id: { gt: 'f000099' } },
    });
  });

  it('a settlement that is not settled stays unreconciled and is never totalled', async () => {
    const { prisma } = prismaWith([[row(1)]]);
    const out = await ledgerDonationTotals(
      prisma,
      { tenantId: 't1', scope },
      ports(settled({ status: 'pending' })),
    );
    expect(out).toMatchObject({
      provedCount: 0,
      unreconciledCount: 1,
      unprovedCount: 1,
      amountsByCurrency: [],
    });
  });

  it('beyond the record bound no total is shown and the result is incomplete', async () => {
    let n = 0;
    const findMany = jest.fn(async () =>
      Array.from({ length: 100 }, () => row(n++)),
    );
    const prisma = {
      alumni_contribution_families: { findMany, count: jest.fn(async () => 0) },
    } as never;
    const out = await ledgerDonationTotals(
      prisma,
      { tenantId: 't1', scope },
      ports(settled()),
    );
    expect(out).toMatchObject({
      complete: false,
      provedCount: 0,
      amountsByCurrency: [],
    });
    expect(findMany).toHaveBeenCalledTimes(
      DONATION_TOTALS_MAX_RECORDS / 100 + 1,
    );
  });
});
