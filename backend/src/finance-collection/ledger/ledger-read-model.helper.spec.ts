import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  LEDGER_RECONCILIATION_GROUP_CAP,
  reconcileByCurrency,
} from './ledger-read-model.helper';

const D = (v: string) => new Prisma.Decimal(v);
const sum = (v: string | null) => ({ amount: v === null ? null : D(v) });

function tx(
  settlements: unknown[],
  allocations: unknown[],
  adjustments: unknown[],
) {
  return {
    collection_settlements: {
      groupBy: jest.fn().mockResolvedValue(settlements),
    },
    ledger_allocations: { groupBy: jest.fn().mockResolvedValue(allocations) },
    ledger_adjustments: { groupBy: jest.fn().mockResolvedValue(adjustments) },
  };
}
const scope = { tenantWide: false, organizationIds: ['s1', 's2'] };

describe('reconcileByCurrency', () => {
  it('scopes every grouped read to tenant and the actor schools, bounded by the cap', async () => {
    const t = tx([], [], []);
    const out = await reconcileByCurrency(t as never, {
      tenantId: 't1',
      scope,
    });
    expect(out).toEqual({ currencies: [], complete: true });
    for (const g of [
      t.collection_settlements,
      t.ledger_allocations,
      t.ledger_adjustments,
    ]) {
      const arg = g.groupBy.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 't1',
        organization_id: { in: ['s1', 's2'] },
      });
      expect(arg.take).toBe(LEDGER_RECONCILIATION_GROUP_CAP);
    }
  });

  it('narrows to one in-scope school and a currency', async () => {
    const t = tx([], [], []);
    await reconcileByCurrency(t as never, {
      tenantId: 't1',
      scope,
      organizationId: 's2',
      currency: 'KES',
    });
    expect(t.ledger_allocations.groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: { in: ['s2'] },
      currency: 'KES',
    });
  });

  it('refuses a school outside scope before reading anything', async () => {
    const t = tx([], [], []);
    await expect(
      reconcileByCurrency(t as never, {
        tenantId: 't1',
        scope,
        organizationId: 'other',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(t.collection_settlements.groupBy).not.toHaveBeenCalled();
  });

  it('sums per currency and never across currencies', async () => {
    const t = tx(
      [
        { currency: 'KES', state: 'captured', _sum: sum('100.00') },
        { currency: 'KES', state: 'manual', _sum: sum('50.00') },
        { currency: 'KES', state: 'pending', _sum: sum('20.00') },
        { currency: 'KES', state: 'failed', _sum: sum('999.00') },
        { currency: 'UGX', state: 'captured', _sum: sum(null) },
      ],
      [
        { currency: 'KES', kind: 'allocate', _sum: sum('90.00') },
        { currency: 'KES', kind: 'unwind', _sum: sum('10.00') },
      ],
      [
        {
          currency: 'KES',
          kind: 'refund',
          status: 'applied',
          _sum: sum('5.00'),
        },
        {
          currency: 'KES',
          kind: 'reversal',
          status: 'requested',
          _sum: sum('7.00'),
        },
        {
          currency: 'KES',
          kind: 'credit',
          status: 'applied',
          _sum: sum('3.00'),
        },
        {
          currency: 'KES',
          kind: 'credit',
          status: 'requested',
          _sum: sum('1.00'),
        },
        {
          currency: 'KES',
          kind: 'refund',
          status: 'rejected',
          _sum: sum('2.00'),
        },
      ],
    );
    const out = await reconcileByCurrency(t as never, {
      tenantId: 't1',
      scope,
    });
    expect(out.complete).toBe(true);
    expect(out.currencies).toEqual([
      {
        currency: 'KES',
        settled: '150.00',
        not_settled: '20.00',
        allocated: '80.00',
        returned: '5.00',
        returns_pending: '7.00',
        credited: '3.00',
        unallocated: '58.00',
        conserved: true,
      },
      {
        currency: 'UGX',
        settled: '0.00',
        not_settled: '0.00',
        allocated: '0.00',
        returned: '0.00',
        returns_pending: '0.00',
        credited: '0.00',
        unallocated: '0.00',
        conserved: true,
      },
    ]);
  });

  it('floors unallocated at zero and flags non-conservation', async () => {
    const t = tx(
      [{ currency: 'KES', state: 'captured', _sum: sum('10.00') }],
      [{ currency: 'KES', kind: 'allocate', _sum: sum('15.00') }],
      [],
    );
    const { currencies } = await reconcileByCurrency(t as never, {
      tenantId: 't1',
      scope,
    });
    expect(currencies[0]).toMatchObject({
      unallocated: '0.00',
      conserved: false,
    });
  });

  it('declares incompleteness when any table hits the group cap', async () => {
    const many = Array.from(
      { length: LEDGER_RECONCILIATION_GROUP_CAP },
      (_, i) => ({
        currency: `C${String(i).padStart(3, '0')}`,
        kind: 'allocate',
        _sum: sum('1.00'),
      }),
    );
    const t = tx([], many, []);
    const out = await reconcileByCurrency(t as never, {
      tenantId: 't1',
      scope,
    });
    expect(out.complete).toBe(false);
    expect(out.currencies).toHaveLength(LEDGER_RECONCILIATION_GROUP_CAP);
  });
});
