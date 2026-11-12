import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { createLedgerFake, type FakeItem } from './asset-stock-ledger.fake';
import { readStockRecords } from './asset-stock-ledger-read.helper';
import { type AssetLeafContext } from './asset-stock-model.helper';
import {
  deriveStockEquation,
  StockEquationUnitError,
  stockEquationStrings,
} from './stock-equation.helper';
import {
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const ITEM_ID = '30000000-0000-4000-8000-000000000001';
const KEEPER = '40000000-0000-4000-8000-000000000001';
const FURNITURE: FakeItem = {
  id: ITEM_ID,
  organization_id: SCHOOL,
  unit: 'box',
  asset_class_code: 'ORDINARY_FURNITURE',
  is_active: true,
};
const ctx: AssetLeafContext = { tenantId: TENANT, leafIds: [SCHOOL] };

const movement = (over: Partial<AssetStockMovementDto>) =>
  Object.assign(new AssetStockMovementDto(), {
    intent_id: 'i-receipt',
    itemId: ITEM_ID,
    type: 'RECEIPT',
    quantity: '10',
    unit: 'box',
    reason: 'delivery',
    ...over,
  });
const hold = (intent: string, quantity: string) =>
  Object.assign(new AssetStockReservationDto(), {
    intent_id: intent,
    action: 'HOLD',
    itemId: ITEM_ID,
    quantity,
    unit: 'box',
    reason: 'class set',
  });

function ledgerWorld(item: FakeItem | null = FURNITURE) {
  const db = createLedgerFake(item);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
  ]);
  const service = new AssetStockLedgerService(db as unknown as PrismaService);
  return { db, service };
}

describe('US-59.4 stock is a ledger of signed movements', () => {
  describe('Scenario: On-hand and available stock derive from signed movements', () => {
    it('receipt 10, reserve 4, release 2, issue 3 gives on_hand 7, active 2, available 5; replays add nothing', async () => {
      const { db, service } = ledgerWorld();
      const run = async () => {
        await service.appendMovement(KEEPER, movement({}));
        // reserve 4 as two holds of 2, so 2 can be released exactly once
        await service.applyReservation(KEEPER, hold('i-hold-a', '2'));
        await service.applyReservation(KEEPER, hold('i-hold-b', '2'));
        await service.applyReservation(
          KEEPER,
          Object.assign(new AssetStockReservationDto(), {
            intent_id: 'i-release-a',
            action: 'RELEASE',
            reservationId: 'res-1',
            expectedStateVersion: 1,
          }),
        );
        await service.appendMovement(
          KEEPER,
          movement({ intent_id: 'i-issue', type: 'ISSUE', quantity: '-3' }),
        );
      };
      await run();
      await run();
      expect(db.stock_movements.rows).toHaveLength(2);
      expect(db.stock_reservations.rows).toHaveLength(2);
      expect(await service.getBalance(KEEPER, ITEM_ID)).toMatchObject({
        on_hand: '7',
        committed: '2',
        available: '5',
      });
      const equation = deriveStockEquation(
        'box',
        db.stock_movements.rows as never,
        db.stock_reservations.rows as never,
      );
      expect(stockEquationStrings(equation)).toMatchObject({
        on_hand: '7',
        committed: '2',
        available: '5',
      });
    });

    it('the pure equation counts each reservation once and keeps buckets distinct', () => {
      const r = { id: 'r1', state: 'HELD', quantity: '2', unit: 'box' };
      const result = deriveStockEquation(
        'box',
        [
          { bucket: 'ON_HAND', quantity: '10', unit: 'box' },
          { bucket: 'ON_HAND', quantity: '-3', unit: 'box' },
          { bucket: 'IN_TRANSIT', quantity: '4', unit: 'box' },
          { bucket: 'QUARANTINED', quantity: '1', unit: 'box' },
        ],
        [r, r, { id: 'r2', state: 'RELEASED', quantity: '2', unit: 'box' }],
      );
      expect(stockEquationStrings(result)).toEqual({
        unit: 'box',
        on_hand: '7',
        in_transit: '4',
        quarantined: '1',
        committed: '2',
        available: '5',
      });
      expect(result.negative).toEqual([]);
    });

    it('a property sweep: random signed sequences project to their ledger sum', () => {
      let seed = 59;
      const rand = () =>
        (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
      for (let run = 0; run < 50; run += 1) {
        const qs = Array.from({ length: 20 }, () =>
          String(Math.floor(rand() * 21) - 10),
        );
        const sum = qs.reduce((acc, q) => acc.plus(q), new Prisma.Decimal(0));
        const result = deriveStockEquation(
          'box',
          qs.map((quantity) => ({ bucket: 'ON_HAND', quantity, unit: 'box' })),
          [],
        );
        expect(result.on_hand.equals(sum)).toBe(true);
        expect(result.negative.includes('on_hand')).toBe(sum.isNegative());
      }
    });

    it('mixed units are refused, never converted', () => {
      expect(() =>
        deriveStockEquation(
          'litre',
          [{ bucket: 'ON_HAND', quantity: '1', unit: 'kg' }],
          [],
        ),
      ).toThrow(StockEquationUnitError);
    });
  });

  describe('Scenario: Counts and variances never overwrite the ledger', () => {
    function readsDb(item: Partial<FakeItem> | null = FURNITURE) {
      const list = (rows: unknown[]) => ({
        findMany: jest.fn().mockResolvedValue(rows),
      });
      const db: any = {
        $queryRaw: jest.fn().mockResolvedValue(item ? [item] : []),
        stock_movements: list([
          {
            id: 'm1',
            movement_type: 'RECEIPT',
            bucket: 'ON_HAND',
            quantity: new Prisma.Decimal('10'),
            unit: 'box',
            lot: 'L-1',
            serial: null,
            expiry: new Date('2027-01-31'),
            source_ref: 'supplier',
            destination_ref: null,
            approved_by: null,
            reason: 'delivery',
            occurred_at: new Date('2026-11-10T08:00:00Z'),
          },
        ]),
        stock_reservations: list([]),
        stock_counts: list([]),
        stock_variances: list([
          {
            id: 'v1',
            count_id: 'c1',
            variance_quantity: new Prisma.Decimal('2'),
            unit: 'box',
            created_at: new Date(),
          },
        ]),
        stock_corrections: list([]),
        $executeRaw: jest.fn(),
      };
      db.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(db));
      return db;
    }

    it('the movement ledger keeps lot, expiry, source, reason and time, scoped by tenant, leaf and item', async () => {
      const db = readsDb();
      const page = await readStockRecords(db, ctx, ITEM_ID, 'movements', {});
      expect(page.items[0]).toMatchObject({
        quantity: '10',
        unit: 'box',
        lot: 'L-1',
        expiry: '2027-01-31',
        source_ref: 'supplier',
        reason: 'delivery',
      });
      expect(db.stock_movements.findMany.mock.calls[0][0]).toMatchObject({
        where: { tenant_id: TENANT, organization_id: SCHOOL, item_id: ITEM_ID },
        take: 26,
      });
      expect(db.$executeRaw).not.toHaveBeenCalled();
    });

    it('a +2 variance stays open (uncorrected) and is a separate record from the ledger', async () => {
      const db = readsDb();
      const page = await readStockRecords(db, ctx, ITEM_ID, 'variances', {
        limit: 500,
      });
      expect(page.items[0]).toMatchObject({
        variance_quantity: '2',
        corrected: false,
      });
      expect(db.stock_variances.findMany.mock.calls[0][0].take).toBe(101);
      expect(db.stock_movements.findMany).not.toHaveBeenCalled();
    });

    it('an unknown or out-of-leaf item is STOCK.ITEM.NOT_FOUND', async () => {
      await expect(
        readStockRecords(readsDb(null), ctx, ITEM_ID, 'counts', {}),
      ).rejects.toMatchObject({ code: 'STOCK.ITEM.NOT_FOUND' });
    });

    it('a medical or food item stays disabled (ASSET.CLASS.NOT_ENABLED)', async () => {
      await expect(
        readStockRecords(
          readsDb({ ...FURNITURE, asset_class_code: 'MEDICAL' }),
          ctx,
          ITEM_ID,
          'movements',
          {},
        ),
      ).rejects.toMatchObject({
        response: { code: 'ASSET.CLASS.NOT_ENABLED' },
      });
    });
  });
});
