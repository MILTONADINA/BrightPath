import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  createStoreTransactionAtomic,
  storeTransactionDigest,
  StoreTransactionInput,
} from './assets-stores-transaction.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-010 (BP-BLUEPRINT-0754-001): a store movement is identified by a stable
 * intent_id bound to a payload digest. The free-text `reference` is a note and
 * never a dedup key.
 */
describe('createStoreTransactionAtomic — FR-010 intent identity', () => {
  const INTENT = 'a1111111-2222-4333-8444-555555555555';
  const OTHER_INTENT = 'b1111111-2222-4333-8444-555555555555';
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

  const stockIn = (
    overrides: Partial<StoreTransactionInput> = {},
  ): StoreTransactionInput => ({
    intent_id: INTENT,
    item_id: 'item-1',
    type: 'stock_in',
    quantity: 10,
    reference: 'PO-1',
    ...overrides,
  });

  it('FR-010 BP-BLUEPRINT-0754-001: a new intent applies once and stores intent + digest', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 0 }]) // FOR UPDATE
      .mockResolvedValueOnce([]) // no committed movement for this intent
      .mockResolvedValueOnce([{ id: 'txn-1', intent_id: INTENT }]); // insert
    const result = await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      stockIn(),
      tenantWideScope,
    );
    expect(result).toEqual({ id: 'txn-1', intent_id: INTENT });
    expect(executeRaw).toHaveBeenCalledTimes(1); // on-hand incremented once
    expect(valuesOf(2)).toContain(INTENT); // insert carries the intent
    expect(valuesOf(2)).toContain(storeTransactionDigest(stockIn()));
  });

  it('FR-010 BP-BLUEPRINT-0754-001: a replay of the same intent returns one movement and adjusts nothing', async () => {
    const payload = stockIn();
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 10 }]) // FOR UPDATE
      .mockResolvedValueOnce([
        {
          id: 'txn-1',
          intent_id: INTENT,
          intent_digest: storeTransactionDigest(payload),
        },
      ]); // committed movement for this intent
    const result = await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      payload,
      tenantWideScope,
    );
    expect(result).toEqual(
      expect.objectContaining({ id: 'txn-1', intent_id: INTENT }),
    );
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(2); // no insert on replay
  });

  it('FR-010 BP-BLUEPRINT-0754-001: the same intent with a changed payload is refused and writes nothing', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 10 }])
      .mockResolvedValueOnce([
        {
          id: 'txn-1',
          intent_id: INTENT,
          intent_digest: storeTransactionDigest(stockIn()),
        },
      ]);
    await expect(
      createStoreTransactionAtomic(
        prisma,
        'tenant-1',
        'user-1',
        stockIn({ quantity: 60 }),
        tenantWideScope,
      ),
    ).rejects.toThrow(ConflictException);
    expect(executeRaw).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it('FR-010 BP-BLUEPRINT-0754-001: a reused free-text reference with a new intent is a second movement', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 40 }]) // FOR UPDATE
      .mockResolvedValueOnce([]) // new intent, no commit
      .mockResolvedValueOnce([{ id: 'txn-2' }]); // insert
    const result = await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      stockIn({ intent_id: OTHER_INTENT, quantity: 40, reference: 'PO-1' }),
      tenantWideScope,
    );
    expect(result).toEqual({ id: 'txn-2' });
    expect(executeRaw).toHaveBeenCalledTimes(1); // applied, not swallowed
    // The reference is no longer a 10-minute dedup window.
    expect(sqlOf(1)).not.toContain('interval');
    expect(sqlOf(1)).not.toContain('reference');
  });

  it('FR-010 BP-BLUEPRINT-0754-001: every intent probe is tenant-scoped', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'item-1', current_quantity: 5 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'txn-3' }]);
    await createStoreTransactionAtomic(
      prisma,
      'tenant-1',
      'user-1',
      stockIn({ type: 'stock_out', quantity: 2, reference: 'ISS-9' }),
      tenantWideScope,
    );
    expect(valuesOf(1)).toContain('tenant-1');
  });
});
