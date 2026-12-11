import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';
import { createLedgerFake, type FakeItem } from './asset-stock-ledger.fake';
import { assertNotIssuingExpiredStock } from './asset-stock-expiry.helper';
import { createStoreTransactionAtomic } from './assets-stores-transaction.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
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
const movement = (over: Partial<AssetStockMovementDto>) =>
  Object.assign(new AssetStockMovementDto(), {
    intent_id: `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
    itemId: ITEM_ID,
    type: 'RECEIPT',
    quantity: '5',
    unit: 'box',
    reason: 'delivery',
    ...over,
  });
const as = { user: { sub: KEEPER } };

async function build() {
  const db = createLedgerFake(ITEM);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
  ]);
  const module: TestingModule = await Test.createTestingModule({
    controllers: [AssetStockLedgerController],
    providers: [
      AssetStockLedgerService,
      { provide: PrismaService, useValue: db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const ledger = module.get(AssetStockLedgerController);
  // One expired lot and one current lot, five boxes each.
  await ledger.appendMovement(as, movement({ lot: 'L-OLD', expiry: PAST }));
  await ledger.appendMovement(as, movement({ lot: 'L-NEW', expiry: FUTURE }));
  return { db, ledger };
}

const EXPIRED = { response: { code: 'STOCK.LOT.EXPIRED' } };

describe('BP-BLUEPRINT-0764-001 lot expiry: expired stock is never issued', () => {
  it('refuses an issue from an expired lot and writes nothing; a current lot still issues', async () => {
    const { db, ledger } = await build();
    await expect(
      ledger.appendMovement(
        as,
        movement({ type: 'ISSUE', quantity: '-1', lot: 'L-OLD' }),
      ),
    ).rejects.toMatchObject(EXPIRED);
    await expect(
      ledger.appendMovement(
        as,
        movement({ type: 'TRANSFER_OUT', quantity: '-1', lot: 'L-OLD' }),
      ),
    ).rejects.toMatchObject(EXPIRED);
    expect(db.stock_movements.rows).toHaveLength(2);
    expect(db.audit_logs.create).toHaveBeenCalledTimes(2);
    await expect(
      ledger.appendMovement(
        as,
        movement({ type: 'ISSUE', quantity: '-1', lot: 'L-NEW' }),
      ),
    ).resolves.toMatchObject({ replayed: false });
    expect(db.stock_movements.rows).toHaveLength(3);
  });

  it('refuses an issue that carries a past expiry', async () => {
    const { db, ledger } = await build();
    await expect(
      ledger.appendMovement(
        as,
        movement({ type: 'ISSUE', quantity: '-1', expiry: PAST }),
      ),
    ).rejects.toMatchObject(EXPIRED);
    expect(db.stock_movements.rows).toHaveLength(2);
  });

  it('refuses an unnamed-lot issue that only expired stock could cover', async () => {
    const { db, ledger } = await build();
    await expect(
      ledger.appendMovement(as, movement({ type: 'ISSUE', quantity: '-6' })),
    ).rejects.toMatchObject(EXPIRED);
    expect(db.stock_movements.rows).toHaveLength(2);
    await expect(
      ledger.appendMovement(as, movement({ type: 'ISSUE', quantity: '-5' })),
    ).resolves.toMatchObject({ replayed: false });
  });

  it('still lets expired stock be disposed of', async () => {
    const { db, ledger } = await build();
    await expect(
      ledger.appendMovement(
        as,
        movement({ type: 'DISPOSAL', quantity: '-5', lot: 'L-OLD' }),
      ),
    ).resolves.toMatchObject({ replayed: false });
    expect(db.stock_movements.rows).toHaveLength(3);
  });

  it('refuses consuming a hold that only expired stock covers', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(
      as,
      movement({ type: 'DISPOSAL', quantity: '-5', lot: 'L-NEW' }),
    );
    const held = await ledger.applyReservation(
      as,
      Object.assign(new AssetStockReservationDto(), {
        intent_id: '60000000-0000-4000-8000-000000000001',
        action: 'HOLD',
        itemId: ITEM_ID,
        quantity: '2',
        unit: 'box',
        reason: 'class set',
      }),
    );
    await expect(
      ledger.applyReservation(
        as,
        Object.assign(new AssetStockReservationDto(), {
          intent_id: '60000000-0000-4000-8000-000000000002',
          action: 'CONSUME',
          reservationId: (held.reservation as { id: string }).id,
          expectedStateVersion: 1,
          reason: 'used',
        }),
      ),
    ).rejects.toMatchObject(EXPIRED);
    expect(db.stock_movements.rows).toHaveLength(3);
  });

  it('refuses a legacy store issue that only expired stock covers', async () => {
    const { db } = await build();
    const legacy = createLedgerFake(ITEM);
    // No earlier legacy row for the intent; every other raw read is the lock.
    legacy.$queryRaw.mockImplementation((sql: Prisma.Sql) =>
      Promise.resolve(
        sql.sql.includes('FROM public.store_transactions') ? [] : [ITEM],
      ),
    );
    legacy.stock_movements.rows.push(
      ...db.stock_movements.rows.filter((r) => r.lot === 'L-OLD'),
    );
    await expect(
      createStoreTransactionAtomic(
        legacy as unknown as PrismaService,
        TENANT,
        KEEPER,
        {
          intent_id: '70000000-0000-4000-8000-000000000001',
          item_id: ITEM_ID,
          type: 'stock_out',
          quantity: 1,
        },
        { tenantWide: false, organizationIds: [SCHOOL] } as never,
      ),
    ).rejects.toMatchObject(EXPIRED);
    expect(legacy.stock_movements.rows).toHaveLength(1);
  });

  it('treats a lot as usable through its own expiry day (UTC)', async () => {
    const db = createLedgerFake(ITEM);
    db.stock_movements.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      item_id: ITEM_ID,
      bucket: 'ON_HAND',
      lot: 'L-DAY',
      expiry: new Date('2027-03-01T00:00:00.000Z'),
      quantity: new Prisma.Decimal(3),
    });
    const issue = {
      type: 'ISSUE',
      bucket: 'ON_HAND',
      quantity: new Prisma.Decimal(-1),
      lot: 'L-DAY',
    };
    const tx = db as unknown as Prisma.TransactionClient;
    const item = ITEM as never;
    await expect(
      assertNotIssuingExpiredStock(
        tx,
        TENANT,
        item,
        issue,
        new Date('2027-03-01T23:59:00.000Z'),
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertNotIssuingExpiredStock(
        tx,
        TENANT,
        item,
        issue,
        new Date('2027-03-02T00:00:00.000Z'),
      ),
    ).rejects.toMatchObject(EXPIRED);
  });

  it('takes the earliest expiry recorded for a lot and lets an unrecorded lot issue', async () => {
    const db = createLedgerFake(ITEM);
    const row = (lot: string, expiry: string | null, quantity: number) => ({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      item_id: ITEM_ID,
      bucket: 'ON_HAND',
      lot,
      expiry: expiry ? new Date(`${expiry}T00:00:00.000Z`) : null,
      quantity: new Prisma.Decimal(quantity),
    });
    db.stock_movements.rows.push(
      row('L-MIX', FUTURE, 2),
      row('L-MIX', PAST, 2),
      row('L-MIX', FUTURE, 1),
      row('L-MIX', null, -1),
    );
    const tx = db as unknown as Prisma.TransactionClient;
    const issue = (lot: string) => ({
      type: 'ISSUE',
      bucket: 'ON_HAND',
      quantity: new Prisma.Decimal(-1),
      lot,
    });
    await expect(
      assertNotIssuingExpiredStock(tx, TENANT, ITEM as never, issue('L-MIX')),
    ).rejects.toMatchObject(EXPIRED);
    await expect(
      assertNotIssuingExpiredStock(tx, TENANT, ITEM as never, issue('L-NONE')),
    ).resolves.toBeUndefined();
    db.stock_movements.groupBy.mockResolvedValueOnce([
      { lot: 'L-NULL', expiry: null, _sum: { quantity: null } },
      { lot: undefined, _sum: { quantity: new Prisma.Decimal(0) } },
      { lot: 'L-U', _sum: { quantity: new Prisma.Decimal(0) } },
    ] as never);
    await expect(
      assertNotIssuingExpiredStock(tx, TENANT, ITEM as never, {
        ...issue('L-NULL'),
        lot: undefined,
      }),
    ).rejects.toMatchObject(EXPIRED);
  });
});
