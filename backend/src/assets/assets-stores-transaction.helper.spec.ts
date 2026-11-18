import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  createStoreTransactionAtomic,
  storeTransactionDigest,
  StoreTransactionInput,
} from './assets-stores-transaction.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { createLedgerFake } from './asset-stock-ledger.fake';
import {
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';

/**
 * FR-010 (BP-BLUEPRINT-0754-001): a store movement is identified by a stable
 * intent_id bound to a payload digest. The free-text `reference` is a note and
 * never a dedup key.
 */
describe('createStoreTransactionAtomic — FR-010 intent identity', () => {
  const INTENT = 'a1111111-2222-4333-8444-555555555555';
  const OTHER_INTENT = 'b1111111-2222-4333-8444-555555555555';
  const tenantWideScope = { tenantWide: true, organizationIds: [] };
  // FR-009/FR-011 (feature-59): the legacy path appends a signed ledger
  // movement and refreshes the projection from the ledger sum, so the tx
  // carries the stateful ledger tables; the raw store_transactions SQL stays
  // a sequenced mock so the intent probe and insert binds are asserted.
  const SCHOOL = 'school-1';
  const lockedItem = {
    id: 'item-1',
    organization_id: SCHOOL,
    unit: 'box',
    asset_class_code: 'ORDINARY_FURNITURE',
    is_active: true,
  };
  const queryRaw = jest.fn();
  let tx: ReturnType<typeof createLedgerFake>;
  let executeRaw: jest.Mock;
  const prisma = {
    $transaction: (cb: (t: unknown) => unknown) =>
      cb({ ...tx, $queryRaw: queryRaw }),
  } as unknown as PrismaService;

  beforeEach(() => {
    tx = createLedgerFake(lockedItem);
    executeRaw = tx.$executeRaw;
  });

  afterEach(() => {
    queryRaw.mockReset();
    jest.clearAllMocks();
  });

  const seedOnHand = (quantity: number) =>
    tx.stock_movements.rows.push({
      id: 'mov-seed',
      tenant_id: 'tenant-1',
      organization_id: SCHOOL,
      item_id: 'item-1',
      bucket: 'ON_HAND',
      quantity: new Prisma.Decimal(quantity),
    });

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
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE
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
    // One signed RECEIPT appended, projection refreshed once from the ledger.
    expect(
      tx.stock_movements.rows.map((r) => [
        r.movement_type,
        (r.quantity as Prisma.Decimal).toString(),
        r.intent_id,
      ]),
    ).toEqual([['RECEIPT', '10', INTENT]]);
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(valuesOf(2)).toContain(INTENT); // insert carries the intent
    expect(valuesOf(2)).toContain(storeTransactionDigest(stockIn()));
  });

  it('FR-010 BP-BLUEPRINT-0754-001: a replay of the same intent returns one movement and adjusts nothing', async () => {
    const payload = stockIn();
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE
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
    expect(tx.stock_movements.rows).toHaveLength(0);
    expect(queryRaw).toHaveBeenCalledTimes(2); // no insert on replay
  });

  it('FR-010 BP-BLUEPRINT-0754-001: the same intent with a changed payload is refused and writes nothing', async () => {
    queryRaw.mockResolvedValueOnce([lockedItem]).mockResolvedValueOnce([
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
    expect(tx.stock_movements.rows).toHaveLength(0);
    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it('FR-010 BP-BLUEPRINT-0754-001: a reused free-text reference with a new intent is a second movement', async () => {
    queryRaw
      .mockResolvedValueOnce([lockedItem]) // FOR UPDATE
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
    expect(tx.stock_movements.rows).toHaveLength(1); // applied, not swallowed
    expect(executeRaw).toHaveBeenCalledTimes(1);
    // The reference is no longer a 10-minute dedup window.
    expect(sqlOf(1)).not.toContain('interval');
    expect(sqlOf(1)).not.toContain('reference');
  });

  it('FR-010 BP-BLUEPRINT-0754-001: every intent probe is tenant-scoped', async () => {
    seedOnHand(5);
    queryRaw
      .mockResolvedValueOnce([lockedItem])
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
    expect(tx.stock_movements.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', intent_id: INTENT },
      select: { id: true },
    });
  });
});

// ===================================================================
// Feature 59 D3 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor. Both the legacy store path
// (createStoreTransactionAtomic) and the ledger service run against one
// stateful ledger double; on-hand and available are then read back.
// ===================================================================

it('BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '20000000-0000-4000-8000-000000000001';
  const ITEM = '30000000-0000-4000-8000-000000000001';
  const KEEPER = '40000000-0000-4000-8000-000000000001';
  const item = {
    id: ITEM,
    organization_id: SCHOOL,
    unit: 'box',
    asset_class_code: 'ORDINARY_FURNITURE',
    is_active: true,
  };
  const db = createLedgerFake(item);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
  ]);
  // Raw SQL router: the legacy store_transactions table is held in memory;
  // every other raw read is the item lock.
  const legacyRows: Array<Record<string, unknown>> = [];
  (db.$queryRaw as jest.Mock).mockImplementation((sql: Prisma.Sql) => {
    const text = sql.sql;
    if (text.includes('INSERT INTO public.store_transactions')) {
      const row = {
        id: `txn-${legacyRows.length + 1}`,
        intent_id: sql.values[7],
        intent_digest: sql.values[8],
      };
      legacyRows.push(row);
      return Promise.resolve([row]);
    }
    if (text.includes('FROM public.store_transactions')) {
      return Promise.resolve(
        legacyRows.filter((r) => sql.values.includes(r.intent_id)),
      );
    }
    return Promise.resolve([item]);
  });
  const scope = { tenantWide: false, organizationIds: [SCHOOL] };
  const prisma = db as unknown as PrismaService;
  const ledger = new AssetStockLedgerService(prisma);
  const legacy = (intent: string, type: string, quantity: number) =>
    createStoreTransactionAtomic(
      prisma,
      TENANT,
      KEEPER,
      { intent_id: intent, item_id: ITEM, type, quantity, reference: 'R-1' },
      scope,
    );

  await ledger.appendMovement(
    KEEPER,
    Object.assign(new AssetStockMovementDto(), {
      intent_id: '50000000-0000-4000-8000-000000000001',
      itemId: ITEM,
      type: 'RECEIPT',
      quantity: '10',
      unit: 'box',
      reason: 'delivery',
    }),
  );
  await legacy('50000000-0000-4000-8000-000000000002', 'stock_in', 5);
  await ledger.applyReservation(
    KEEPER,
    Object.assign(new AssetStockReservationDto(), {
      intent_id: '50000000-0000-4000-8000-000000000003',
      action: 'HOLD',
      itemId: ITEM,
      quantity: '4',
      unit: 'box',
      reason: 'class set',
    }),
  );
  const issue = '50000000-0000-4000-8000-000000000004';
  await legacy(issue, 'stock_out', 3);
  // A replay of the same intent returns the first movement and appends nothing.
  await legacy(issue, 'stock_out', 3);

  // Signed ledger: +10, +5, -3 in ON_HAND. No stored quantity is adjusted in
  // place; the projection is recomputed from the ledger sum.
  expect(
    db.stock_movements.rows.map((r) => [
      r.movement_type,
      (r.quantity as Prisma.Decimal).toString(),
      r.bucket,
    ]),
  ).toEqual([
    ['RECEIPT', '10', 'ON_HAND'],
    ['RECEIPT', '5', 'ON_HAND'],
    ['ISSUE', '-3', 'ON_HAND'],
  ]);
  const executed = db.$executeRaw.mock.calls.map(
    (c: unknown[]) => (c[0] as Prisma.Sql).sql,
  );
  for (const text of executed) {
    expect(text).not.toMatch(/current_quantity\s*[-+]/);
  }

  // on_hand = sum(signed ON_HAND movements); available = on_hand - HELD.
  await expect(ledger.getBalance(KEEPER, ITEM)).resolves.toMatchObject({
    on_hand: '12',
    committed: '4',
    available: '8',
  });

  // An issue that would eat into held stock is refused and appends nothing.
  await expect(
    legacy('50000000-0000-4000-8000-000000000005', 'stock_out', 9),
  ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
  expect(db.stock_movements.rows).toHaveLength(3);
  await expect(ledger.getBalance(KEEPER, ITEM)).resolves.toMatchObject({
    on_hand: '12',
    available: '8',
  });
});
