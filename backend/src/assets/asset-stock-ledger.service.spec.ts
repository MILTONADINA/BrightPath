import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { AssetStockCountsService } from './asset-stock-counts.service';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { AssetStockCountsController } from './asset-stock-counts.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  AssetStockCorrectionDto,
  AssetStockCountDto,
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';
import { createLedgerFake, type FakeItem } from './asset-stock-ledger.fake';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ITEM_ID = 'item-1';
const KEEPER = 'keeper-1';
const APPROVER = 'approver-1';
const FURNITURE: FakeItem = {
  id: ITEM_ID,
  organization_id: SCHOOL,
  unit: 'box',
  asset_class_code: 'ORDINARY_FURNITURE',
  is_active: true,
};

const movement = (over: Partial<AssetStockMovementDto>) =>
  Object.assign(new AssetStockMovementDto(), {
    intent_id: 'intent-move-01',
    itemId: ITEM_ID,
    type: 'RECEIPT',
    quantity: '10',
    unit: 'box',
    reason: 'delivery',
    ...over,
  });
const reservation = (over: Partial<AssetStockReservationDto>) =>
  Object.assign(new AssetStockReservationDto(), {
    intent_id: 'intent-res-01',
    action: 'HOLD',
    itemId: ITEM_ID,
    quantity: '2',
    unit: 'box',
    reason: 'class set',
    ...over,
  });

async function build(item: FakeItem | null = FURNITURE) {
  const db = createLedgerFake(item);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
    { role: 'admin', organization_id: SCHOOL },
  ]);
  const module: TestingModule = await Test.createTestingModule({
    controllers: [AssetStockLedgerController, AssetStockCountsController],
    providers: [
      AssetStockLedgerService,
      AssetStockCountsService,
      { provide: PrismaService, useValue: db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return {
    db,
    ledger: module.get(AssetStockLedgerController),
    counts: module.get(AssetStockCountsController),
  };
}
const as = (sub: string) => ({ user: { sub } });

describe('FR-009 BP-BLUEPRINT-0754-001: stock is a ledger of signed movements', () => {
  it('derives on-hand 7, committed 2 and available 5 from receipt 10, two holds of 2, one release and issue 3, and replays change nothing', async () => {
    const { db, ledger } = await build();
    const req = as(KEEPER);
    const steps = async () => {
      await ledger.appendMovement(req, movement({ intent_id: 'i-receipt' }));
      await ledger.applyReservation(
        req,
        reservation({ intent_id: 'i-hold-a' }),
      );
      await ledger.applyReservation(
        req,
        reservation({ intent_id: 'i-hold-b' }),
      );
      await ledger.applyReservation(
        req,
        reservation({
          intent_id: 'i-release-a',
          action: 'RELEASE',
          itemId: undefined,
          quantity: undefined,
          unit: undefined,
          reason: undefined,
          reservationId: 'res-1',
          expectedStateVersion: 1,
        }),
      );
      await ledger.appendMovement(
        req,
        movement({ intent_id: 'i-issue', type: 'ISSUE', quantity: '-3' }),
      );
    };
    await steps();
    await steps();
    expect(db.stock_movements.rows).toHaveLength(2);
    expect(db.stock_reservations.rows).toHaveLength(2);
    expect(await ledger.getBalance(req, ITEM_ID)).toEqual({
      item_id: ITEM_ID,
      unit: 'box',
      on_hand: '7',
      in_transit: '0',
      quarantined: '0',
      committed: '2',
      available: '5',
    });
  });

  it('keeps one movement with its lot, expiry, source, destination, reason and time on replay', async () => {
    const { db, ledger } = await build();
    const dto = movement({
      lot: 'L-9',
      expiry: '2027-06-30',
      source: 'supplier',
      destination: 'store room',
    });
    const first = await ledger.appendMovement(as(KEEPER), dto);
    const again = await ledger.appendMovement(as(KEEPER), dto);
    expect(again).toMatchObject({ replayed: true });
    expect(db.stock_movements.rows).toHaveLength(1);
    expect(first.movement).toMatchObject({
      lot: 'L-9',
      source_ref: 'supplier',
      destination_ref: 'store room',
      reason: 'delivery',
      created_by: KEEPER,
    });
    expect(db.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('refuses the same intent with a different body (409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST) and records nothing more', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(as(KEEPER), movement({}));
    await expect(
      ledger.appendMovement(as(KEEPER), movement({ quantity: '11' })),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(db.stock_movements.rows).toHaveLength(1);
  });

  it('treats 3 and 3.0 as the same request', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(as(KEEPER), movement({ quantity: '3' }));
    const again = await ledger.appendMovement(
      as(KEEPER),
      movement({ quantity: '3.0' }),
    );
    expect(again).toMatchObject({ replayed: true });
    expect(db.stock_movements.rows).toHaveLength(1);
  });

  it('refuses a sign that contradicts the type (STOCK.MOVEMENT.SIGN_INVALID)', async () => {
    const { db, ledger } = await build();
    await expect(
      ledger.appendMovement(
        as(KEEPER),
        movement({ type: 'ISSUE', quantity: '3' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'STOCK.MOVEMENT.SIGN_INVALID' },
    });
    await expect(
      ledger.appendMovement(as(KEEPER), movement({ quantity: '-3' })),
    ).rejects.toMatchObject({
      response: { code: 'STOCK.MOVEMENT.SIGN_INVALID' },
    });
    expect(db.stock_movements.rows).toHaveLength(0);
  });

  it('refuses an issue beyond on-hand, or beyond what is not held (STOCK.BALANCE.NEGATIVE)', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(as(KEEPER), movement({ quantity: '10' }));
    await expect(
      ledger.appendMovement(
        as(KEEPER),
        movement({ intent_id: 'i-big', type: 'ISSUE', quantity: '-11' }),
      ),
    ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
    await ledger.applyReservation(as(KEEPER), reservation({ quantity: '8' }));
    await expect(
      ledger.appendMovement(
        as(KEEPER),
        movement({ intent_id: 'i-held', type: 'ISSUE', quantity: '-3' }),
      ),
    ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
    expect(db.stock_movements.rows).toHaveLength(1);
  });

  it('refuses a hold larger than the available stock and counts a hold once', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(as(KEEPER), movement({ quantity: '5' }));
    await ledger.applyReservation(as(KEEPER), reservation({ quantity: '4' }));
    await expect(
      ledger.applyReservation(
        as(KEEPER),
        reservation({ intent_id: 'i-hold-2', quantity: '2' }),
      ),
    ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
    expect(db.stock_reservations.rows).toHaveLength(1);
  });

  it('consumes a reservation into exactly one issue and refuses a second resolution (409 STOCK.RESERVATION.STALE)', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(as(KEEPER), movement({ quantity: '10' }));
    await ledger.applyReservation(as(KEEPER), reservation({ quantity: '4' }));
    const consume = reservation({
      intent_id: 'i-consume',
      action: 'CONSUME',
      itemId: undefined,
      quantity: undefined,
      unit: undefined,
      reason: undefined,
      reservationId: 'res-1',
      expectedStateVersion: 1,
    });
    const done = await ledger.applyReservation(as(KEEPER), consume);
    expect(done.reservation).toMatchObject({
      state: 'CONSUMED',
      state_version: 2,
    });
    expect((await ledger.applyReservation(as(KEEPER), consume)).replayed).toBe(
      true,
    );
    await expect(
      ledger.applyReservation(as(KEEPER), { ...consume, intent_id: 'i-other' }),
    ).rejects.toMatchObject({ response: { code: 'STOCK.RESERVATION.STALE' } });
    const balance = await ledger.getBalance(as(KEEPER), ITEM_ID);
    expect(balance).toMatchObject({
      on_hand: '6',
      committed: '0',
      available: '6',
    });
    expect(
      db.stock_movements.rows.filter((m) => m.movement_type === 'ISSUE'),
    ).toHaveLength(1);
  });
});

describe('FR-012 BP-BLUEPRINT-0755-001: units and classes are never mixed or assumed', () => {
  it('refuses a unit that is not the item unit (STOCK.UNIT.MISMATCH)', async () => {
    const { db, ledger } = await build();
    await expect(
      ledger.appendMovement(as(KEEPER), movement({ unit: 'kg' })),
    ).rejects.toMatchObject({ response: { code: 'STOCK.UNIT.MISMATCH' } });
    expect(db.stock_movements.rows).toHaveLength(0);
  });

  it('refuses an item with no unit (STOCK.UNIT.MISSING)', async () => {
    const { ledger } = await build({ ...FURNITURE, unit: null });
    await expect(
      ledger.appendMovement(as(KEEPER), movement({})),
    ).rejects.toMatchObject({ response: { code: 'STOCK.UNIT.MISSING' } });
  });

  it.each(['MEDICAL', 'LABORATORY', 'FOOD', 'HAZARDOUS', null])(
    'keeps class %s stock disabled (ASSET.CLASS.NOT_ENABLED)',
    async (cls) => {
      const { db, ledger } = await build({
        ...FURNITURE,
        asset_class_code: cls,
      });
      await expect(
        ledger.appendMovement(as(KEEPER), movement({})),
      ).rejects.toMatchObject({
        response: { code: 'ASSET.CLASS.NOT_ENABLED' },
      });
      expect(db.stock_movements.rows).toHaveLength(0);
    },
  );

  it('refuses to classify an item into a disabled class and classifies into an enabled one', async () => {
    const { db, ledger } = await build({
      ...FURNITURE,
      asset_class_code: null,
    });
    await expect(
      ledger.classifyItem(as(APPROVER), ITEM_ID, { classCode: 'HAZARDOUS' }),
    ).rejects.toMatchObject({ response: { code: 'ASSET.CLASS.NOT_ENABLED' } });
    expect(db.$executeRaw).not.toHaveBeenCalled();
    await expect(
      ledger.classifyItem(as(APPROVER), ITEM_ID, {
        classCode: 'ORDINARY_FURNITURE',
      }),
    ).resolves.toEqual({
      item_id: ITEM_ID,
      asset_class_code: 'ORDINARY_FURNITURE',
    });
    expect(db.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});

describe('FR-014 BP-BLUEPRINT-0755-001: ledger operations are tenant and school scoped', () => {
  it('answers 404 for an item outside the caller scope and writes nothing', async () => {
    const { db, ledger } = await build(null);
    await expect(
      ledger.appendMovement(as(KEEPER), movement({})),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.stock_movements.create).not.toHaveBeenCalled();
  });

  it('binds the item lookup to the tenant and the caller schools', async () => {
    const { db, ledger } = await build();
    await ledger.appendMovement(as(KEEPER), movement({}));
    const [sql] = db.$queryRaw.mock.calls[0];
    expect(sql.values).toEqual(
      expect.arrayContaining([ITEM_ID, TENANT, SCHOOL]),
    );
  });

  it('refuses a caller with no grant for the capability (403) before reading anything', async () => {
    const { db, ledger } = await build();
    db.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: SCHOOL },
    ]);
    await expect(
      ledger.appendMovement(as('student-1'), movement({})),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a store keeper the correction approval capability', async () => {
    const { db, counts } = await build();
    db.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: SCHOOL },
    ]);
    await expect(
      counts.correctVariance(as(KEEPER), 'var-1', {
        intent_id: 'i-c',
        reason: 'recount',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a legacy item with no school (ASSET.INVENTORY.SCHOOL_REQUIRED)', async () => {
    const { ledger } = await build({ ...FURNITURE, organization_id: null });
    await expect(
      ledger.appendMovement(as(KEEPER), movement({})),
    ).rejects.toMatchObject({
      response: { code: 'ASSET.INVENTORY.SCHOOL_REQUIRED' },
    });
  });
});

describe('FR-011 BP-BLUEPRINT-0755-001: counts and variances never overwrite the ledger', () => {
  const count = (over: Partial<AssetStockCountDto> = {}) =>
    Object.assign(new AssetStockCountDto(), {
      intent_id: 'intent-count-01',
      itemId: ITEM_ID,
      countedQuantity: '12',
      unit: 'box',
      ...over,
    });
  const fix = (over: Partial<AssetStockCorrectionDto> = {}) =>
    Object.assign(new AssetStockCorrectionDto(), {
      intent_id: 'intent-fix-01',
      reason: 'recounted twice',
      ...over,
    });

  async function withLedger10() {
    const ctx = await build();
    await ctx.ledger.appendMovement(as(KEEPER), movement({}));
    return ctx;
  }

  it('records a count of 12 against a ledger of 10 as a variance of +2, leaving the ledger and the stored quantity untouched', async () => {
    const { db, ledger, counts } = await withLedger10();
    // FR-009 (feature-59): the setup receipt refreshed the projection once;
    // recording the count must not refresh or overwrite it again.
    const refreshesBefore = db.$executeRaw.mock.calls.length;
    expect(refreshesBefore).toBe(1);
    const result = await counts.recordCount(as(KEEPER), count());
    expect(result.variance).toMatchObject({
      variance_quantity: new Prisma.Decimal(2),
    });
    expect(result.count).toMatchObject({
      counted_quantity: new Prisma.Decimal(12),
      expected_on_hand: new Prisma.Decimal(10),
    });
    expect(db.stock_movements.rows).toHaveLength(1);
    expect(db.$executeRaw).toHaveBeenCalledTimes(refreshesBefore);
    expect(await ledger.getBalance(as(KEEPER), ITEM_ID)).toMatchObject({
      on_hand: '10',
    });
  });

  it('opens no variance when the count matches, and replays one count', async () => {
    const { db, counts } = await withLedger10();
    const first = await counts.recordCount(
      as(KEEPER),
      count({ countedQuantity: '10' }),
    );
    expect(first.variance).toBeNull();
    const again = await counts.recordCount(
      as(KEEPER),
      count({ countedQuantity: '10' }),
    );
    expect(again.replayed).toBe(true);
    expect(db.stock_counts.rows).toHaveLength(1);
    await expect(
      counts.recordCount(as(KEEPER), count({ countedQuantity: '9' })),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a count in another unit (STOCK.UNIT.MISMATCH)', async () => {
    const { counts } = await withLedger10();
    await expect(
      counts.recordCount(as(KEEPER), count({ unit: 'kg' })),
    ).rejects.toMatchObject({ response: { code: 'STOCK.UNIT.MISMATCH' } });
  });

  it('refuses the counter approving their own variance (403 STOCK.CORRECTION.SEPARATION_OF_DUTIES)', async () => {
    const { db, counts } = await withLedger10();
    await counts.recordCount(as(KEEPER), count());
    await expect(
      counts.correctVariance(as(KEEPER), 'var-1', fix()),
    ).rejects.toMatchObject({
      response: { code: 'STOCK.CORRECTION.SEPARATION_OF_DUTIES' },
    });
    expect(db.stock_corrections.rows).toHaveLength(0);
  });

  it('lets an independent approver correct once: one adjustment movement brings on-hand to 12', async () => {
    const { db, ledger, counts } = await withLedger10();
    await counts.recordCount(as(KEEPER), count());
    const done = await counts.correctVariance(as(APPROVER), 'var-1', fix());
    expect(done.replayed).toBe(false);
    expect(db.stock_movements.rows.at(-1)).toMatchObject({
      movement_type: 'ADJUSTMENT',
      approved_by: APPROVER,
      created_by: KEEPER,
    });
    expect(await ledger.getBalance(as(KEEPER), ITEM_ID)).toMatchObject({
      on_hand: '12',
    });
    expect(
      (await counts.correctVariance(as(APPROVER), 'var-1', fix())).replayed,
    ).toBe(true);
    await expect(
      counts.correctVariance(
        as(APPROVER),
        'var-1',
        fix({ intent_id: 'intent-fix-02' }),
      ),
    ).rejects.toThrow('already corrected');
  });

  it('refuses a correction when stock moved after the count (409 STOCK.COUNT.STALE)', async () => {
    const { db, ledger, counts } = await withLedger10();
    await counts.recordCount(as(KEEPER), count());
    await new Promise((r) => setTimeout(r, 5));
    await ledger.appendMovement(
      as(KEEPER),
      movement({ intent_id: 'i-late', type: 'ISSUE', quantity: '-1' }),
    );
    await expect(
      counts.correctVariance(as(APPROVER), 'var-1', fix()),
    ).rejects.toMatchObject({ response: { code: 'STOCK.COUNT.STALE' } });
    expect(db.stock_corrections.rows).toHaveLength(0);
  });
});
