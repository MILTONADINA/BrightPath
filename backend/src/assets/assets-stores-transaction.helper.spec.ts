import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createStoreTransactionAtomic } from './assets-stores-transaction.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The `reference` idempotency window: a storekeeper-typed label must only
 * dedupe a genuine retry (same quantity, seconds apart) — never swallow a real
 * later movement that happens to reuse a recurring PO number.
 */
describe('createStoreTransactionAtomic — reference idempotency', () => {
  const tenantWideScope = { tenantWide: true, organizationIds: [] };
  const queryRaw = jest.fn();
  const executeRaw = jest.fn();
  const prisma = {
    $transaction: (cb: (tx: unknown) => unknown) =>
      cb({ $queryRaw: queryRaw, $executeRaw: executeRaw }),
  } as unknown as PrismaService;

  afterEach(() => jest.clearAllMocks());

  const sqlOf = (call: number) =>
    (queryRaw.mock.calls[call][0] as Prisma.Sql).sql;
  const valuesOf = (call: number) =>
    (queryRaw.mock.calls[call][0] as Prisma.Sql).values;

  it('bounds the dedup match by quantity and a 10-minute window', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 10 }]) // FOR UPDATE
      .mockResolvedValueOnce([{ id: 'txn-1' }]); // dedup SELECT hits
    const result = await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      { item_id: 'item-1', type: 'stock_in', quantity: 40, reference: 'PO-1' },
      tenantWideScope,
    );
    expect(result).toEqual({ id: 'txn-1' });
    expect(sqlOf(1)).toContain("created_at > now() - interval '10 minutes'");
    expect(valuesOf(1)).toContain(40);
    // A true retry adjusts nothing.
    expect(executeRaw).not.toHaveBeenCalled();
  });

  // Regression: the old helper matched on (tenant,item,type,reference) only, so
  // a reused PO number with a NEW quantity returned the old row and never
  // incremented on-hand — a 201 for a delivery that was never recorded.
  it('409s when the same reference is reused for a different quantity', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 40 }]) // FOR UPDATE
      .mockResolvedValueOnce([]) // no same-quantity retry
      .mockResolvedValueOnce([{ id: 'txn-1' }]); // clash: different quantity
    await expect(
      createStoreTransactionAtomic(
        prisma,
        'tenant-1',
        'user-1',
        {
          item_id: 'item-1',
          type: 'stock_in',
          quantity: 60,
          reference: 'PO-2026-01',
        },
        tenantWideScope,
      ),
    ).rejects.toThrow(ConflictException);
    // Nothing written, nothing adjusted — the caller must resubmit.
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(3);
  });

  // Same reference, same quantity, but outside the retry window (the dedup
  // SELECT returns nothing): a genuine recurring restock must still be applied.
  it('applies the movement when a stale reference no longer matches', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 40 }]) // FOR UPDATE
      .mockResolvedValueOnce([]) // outside the window
      .mockResolvedValueOnce([]) // no differing-quantity clash
      .mockResolvedValueOnce([{ id: 'txn-2' }]); // insert
    const result = await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      {
        item_id: 'item-1',
        type: 'stock_in',
        quantity: 40,
        reference: 'PO-2026-01',
      },
      tenantWideScope,
    );
    expect(result).toEqual({ id: 'txn-2' });
    expect(executeRaw).toHaveBeenCalledTimes(1); // on-hand incremented
    expect(executeRaw.mock.calls[0][0].values).toContain(40);
  });

  it('keeps every reference probe tenant-scoped', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 5 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'txn-3' }]);
    await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      {
        item_id: 'item-1',
        type: 'stock_out',
        quantity: 2,
        reference: 'ISS-9',
      },
      tenantWideScope,
    );
    expect(valuesOf(1)).toContain('tenant-1');
    expect(valuesOf(2)).toContain('tenant-1');
  });
});
