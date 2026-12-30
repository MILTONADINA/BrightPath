import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import {
  AssetStockExpiredLotQuarantineDto,
  AssetStockMovementDto,
} from './dto/asset-stock-ledger.dto';
import { createLedgerFake, type FakeItem } from './asset-stock-ledger.fake';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const OTHER_SCHOOL = '20000000-0000-4000-8000-000000000002';
const ITEM_ID = '30000000-0000-4000-8000-000000000001';
const KEEPER = '40000000-0000-4000-8000-000000000001';
const ITEM: FakeItem = {
  id: ITEM_ID,
  organization_id: SCHOOL,
  unit: 'box',
  asset_class_code: 'ORDINARY_FURNITURE',
  is_active: true,
};
const PAST = '2020-01-31';
const FUTURE = '2099-12-31';

let seq = 0;
const nextIntent = () =>
  `60000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
const movement = (over: Partial<AssetStockMovementDto>) =>
  Object.assign(new AssetStockMovementDto(), {
    intent_id: nextIntent(),
    itemId: ITEM_ID,
    type: 'RECEIPT',
    quantity: '5',
    unit: 'box',
    reason: 'delivery',
    ...over,
  });
const quarantine = (over: Partial<AssetStockExpiredLotQuarantineDto> = {}) =>
  Object.assign(new AssetStockExpiredLotQuarantineDto(), {
    intent_id: nextIntent(),
    itemId: ITEM_ID,
    lot: 'L-OLD',
    unit: 'box',
    reason: 'lot expired',
    ...over,
  });

type Db = ReturnType<typeof createLedgerFake>;

async function build(item: FakeItem | null = ITEM) {
  const db = createLedgerFake(item);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
  ]);
  // Record which transaction each movement write ran inside.
  let txSeq = 0;
  let current: number | null = null;
  const txOfCreate: (number | null)[] = [];
  db.$transaction.mockImplementation(async (fn: (tx: Db) => unknown) => {
    current = ++txSeq;
    try {
      return await fn(db);
    } finally {
      current = null;
    }
  });
  const create = db.stock_movements.create.getMockImplementation()!;
  db.stock_movements.create.mockImplementation((args) => {
    txOfCreate.push(current);
    return create(args);
  });
  const service = new AssetStockLedgerService(db as unknown as PrismaService);
  if (item) {
    await service.appendMovement(
      KEEPER,
      movement({ lot: 'L-OLD', expiry: PAST }),
    );
    await service.appendMovement(
      KEEPER,
      movement({ lot: 'L-NEW', expiry: FUTURE }),
    );
  }
  // Another tenant's and another school's rows of the same item and lot.
  db.stock_movements.rows.push(
    {
      id: 'foreign-tenant',
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL,
      item_id: ITEM_ID,
      bucket: 'ON_HAND',
      lot: 'L-OLD',
      expiry: new Date(PAST),
      quantity: new Prisma.Decimal(40),
    },
    {
      id: 'foreign-school',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      item_id: ITEM_ID,
      bucket: 'ON_HAND',
      lot: 'L-OLD',
      expiry: new Date(PAST),
      quantity: new Prisma.Decimal(50),
    },
  );
  return { db, service, txOfCreate };
}

const code = (c: string) => ({ response: { code: c } });

describe('BP-BLUEPRINT-0764-001 FR-012 expired lot moves to quarantine atomically', () => {
  it('moves the whole on-hand of an expired lot to QUARANTINED as one paired write', async () => {
    const { db, service, txOfCreate } = await build();
    const before = db.stock_movements.rows.length;
    const projectionCalls = db.$executeRaw.mock.calls.length;
    const res = await service.quarantineExpiredLot(KEEPER, quarantine());
    expect(res.replayed).toBe(false);
    expect(res.quantity.toString()).toBe('5');
    expect(db.stock_movements.rows.length).toBe(before + 2);
    expect(res.out).toMatchObject({
      movement_type: 'TRANSFER_OUT',
      bucket: 'ON_HAND',
      lot: 'L-OLD',
      unit: 'box',
      expiry: new Date(PAST),
    });
    expect(res.out.quantity.toString()).toBe('-5');
    expect(res.in).toMatchObject({
      movement_type: 'TRANSFER_IN',
      bucket: 'QUARANTINED',
      lot: 'L-OLD',
      unit: 'box',
      expiry: new Date(PAST),
    });
    expect(res.in!.quantity.toString()).toBe('5');
    // Both legs were written inside the same single transaction.
    const legs = txOfCreate.slice(-2);
    expect(legs[0]).not.toBeNull();
    expect(legs[0]).toBe(legs[1]);
    // The legacy projection was refreshed in that transaction.
    const refresh = db.$executeRaw.mock.calls.slice(projectionCalls);
    expect(refresh).toHaveLength(1);
    expect((refresh[0][0] as Prisma.Sql).sql).toContain('current_quantity');
    // Balances add up: 10 received, 5 still on hand, 5 quarantined.
    const balance = await service.getBalance(KEEPER, ITEM_ID);
    expect(balance).toMatchObject({ on_hand: '5', quarantined: '5' });
    expect(db.audit_logs.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        changes: expect.objectContaining({
          event: 'asset.stock.lot.expired_quarantined',
          quantity: '5',
        }),
      }),
    });
  });

  it('refuses a lot that is not yet expired, a lot with nothing on hand and a move that would breach held stock, writing nothing', async () => {
    const { db, service } = await build();
    const rows = db.stock_movements.rows.length;
    const audits = db.audit_logs.create.mock.calls.length;
    const projections = db.$executeRaw.mock.calls.length;
    await expect(
      service.quarantineExpiredLot(KEEPER, quarantine({ lot: 'L-NEW' })),
    ).rejects.toMatchObject(code('STOCK.LOT.NOT_EXPIRED'));
    await expect(
      service.quarantineExpiredLot(KEEPER, quarantine({ lot: 'L-NONE' })),
    ).rejects.toMatchObject(code('STOCK.LOT.NOTHING_ON_HAND'));
    // Six of the ten on hand are held, so moving five would breach the hold.
    db.stock_reservations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      item_id: ITEM_ID,
      state: 'HELD',
      quantity: new Prisma.Decimal(6),
    });
    await expect(
      service.quarantineExpiredLot(KEEPER, quarantine()),
    ).rejects.toMatchObject(code('STOCK.BALANCE.NEGATIVE'));
    expect(db.stock_movements.rows.length).toBe(rows);
    expect(db.audit_logs.create.mock.calls.length).toBe(audits);
    expect(db.$executeRaw.mock.calls.length).toBe(projections);
  });

  it('a replay of the same intent returns the recorded pair and writes nothing new', async () => {
    const { db, service } = await build();
    const dto = quarantine();
    const first = await service.quarantineExpiredLot(KEEPER, dto);
    const rows = db.stock_movements.rows.length;
    const audits = db.audit_logs.create.mock.calls.length;
    const again = await service.quarantineExpiredLot(KEEPER, { ...dto });
    expect(again.replayed).toBe(true);
    expect(again.out.id).toBe(first.out.id);
    expect(again.in!.id).toBe(first.in!.id);
    expect(again.quantity.toString()).toBe('5');
    expect(db.stock_movements.rows.length).toBe(rows);
    expect(db.audit_logs.create.mock.calls.length).toBe(audits);
    // The same intent with a different body is a conflict, not a second move.
    await expect(
      service.quarantineExpiredLot(KEEPER, { ...dto, reason: 'other' }),
    ).rejects.toMatchObject(
      code('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'),
    );
    expect(db.stock_movements.rows.length).toBe(rows);
  });

  it('a concurrent duplicate that loses the unique race replays the winner', async () => {
    const { db, service } = await build();
    const dto = quarantine();
    const first = await service.quarantineExpiredLot(KEEPER, dto);
    const rows = db.stock_movements.rows.length;
    // The loser saw no prior pair inside its transaction, then hit the key.
    db.stock_movements.findFirst.mockResolvedValueOnce(null);
    db.stock_movements.create.mockRejectedValueOnce({ code: 'P2002' });
    const lost = await service.quarantineExpiredLot(KEEPER, { ...dto });
    expect(lost).toMatchObject({ replayed: true });
    expect(lost.out.id).toBe(first.out.id);
    expect(db.stock_movements.rows.length).toBe(rows);
    // An intent bound outside this school is a conflict, never a second move.
    db.stock_movements.create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(
      service.quarantineExpiredLot(KEEPER, quarantine()),
    ).rejects.toMatchObject(
      code('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'),
    );
    expect(db.stock_movements.rows.length).toBe(rows);
  });

  it("never reads or moves another tenant's or school's stock", async () => {
    const { db, service } = await build();
    db.stock_movements.groupBy.mockClear();
    db.stock_movements.findFirst.mockClear();
    db.$queryRaw.mockClear();
    const res = await service.quarantineExpiredLot(KEEPER, quarantine());
    // Only this school's five boxes moved; the foreign 40 and 50 were ignored.
    expect(res.quantity.toString()).toBe('5');
    const foreign = db.stock_movements.rows.filter((r) =>
      ['foreign-tenant', 'foreign-school'].includes(r.id as string),
    );
    expect(
      foreign.map((r) => (r.quantity as Prisma.Decimal).toString()),
    ).toEqual(['40', '50']);
    for (const call of [
      ...db.stock_movements.groupBy.mock.calls,
      ...db.stock_movements.findFirst.mock.calls,
    ]) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    for (const leg of [res.out, res.in!]) {
      expect(leg).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
    }
    // The item is locked inside the caller's tenant and school.
    const lock = db.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(lock.sql).toContain('FOR UPDATE');
    expect(lock.values).toEqual(expect.arrayContaining([ITEM_ID, TENANT]));
    // An item outside the caller's scope is a 404 and nothing is written.
    const outside = await build(null);
    await expect(
      outside.service.quarantineExpiredLot(KEEPER, quarantine()),
    ).rejects.toMatchObject({ status: 404 });
    expect(outside.db.stock_movements.create).not.toHaveBeenCalled();
  });

  it('after the move an ISSUE from the lot is still refused while DISPOSAL from QUARANTINED is allowed', async () => {
    const { service } = await build();
    await service.quarantineExpiredLot(KEEPER, quarantine());
    await expect(
      service.appendMovement(
        KEEPER,
        movement({ type: 'ISSUE', quantity: '-1', lot: 'L-OLD' }),
      ),
    ).rejects.toMatchObject(code('STOCK.LOT.EXPIRED'));
    const disposed = await service.appendMovement(
      KEEPER,
      movement({
        type: 'DISPOSAL',
        quantity: '-5',
        bucket: 'QUARANTINED',
        lot: 'L-OLD',
      }),
    );
    expect(disposed.replayed).toBe(false);
    const balance = await service.getBalance(KEEPER, ITEM_ID);
    expect(balance).toMatchObject({ on_hand: '5', quarantined: '0' });
  });
});
