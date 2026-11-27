import { Prisma } from '@prisma/client';
import { rowActivationBlockers } from '../common/release-global-ac.helper';
import { ASSET_MODEL_SIGNALS } from './asset-model-signals.helper';
import { createLedgerFake, type FakeItem } from './asset-stock-ledger.fake';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { AssetStockMovementDto } from './dto/asset-stock-ledger.dto';
import { AssetStockReservationDto } from './dto/asset-stock-ledger.dto';
import {
  EquationReservation,
  deriveStockEquation,
} from './stock-equation.helper';

/**
 * Feature 59 FR-016 / FR-017 row proofs (W15).
 *
 * FR-016: the eight rows carry BP_GLOBAL_AC_001..012 = PENDING and AC-013 =
 * APPLIES. A PENDING cell blocks activation everywhere, and the implementation
 * must still meet AC-004 (one intent id per movement), AC-006 (exact decimal)
 * and AC-011 (signals with owner, threshold and runbook). The exact missing
 * decision is the LB-06 review that replaces those cells: no owner/threshold is
 * recorded for the asset signals, so they stay explicit PENDING markers and
 * the activation register still reports every row blocked.
 *
 * FR-017: the database half (a BEFORE UPDATE OR DELETE trigger plus no
 * UPDATE/DELETE grant to any client role) lives in supabase/ migrations, which
 * this backend mount cannot exercise. The in-mount half is proved here: a
 * reservation moves only HELD -> RELEASED or HELD -> CONSUMED by
 * compare-and-set on state_version, a lost race is refused, and the backend
 * only ever inserts movements or holds — it never rewrites a ledger row.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ITEM_ID = 'item-1';
const KEEPER = 'keeper-1';

const FURNITURE: FakeItem = {
  id: ITEM_ID,
  organization_id: SCHOOL,
  unit: 'box',
  asset_class_code: 'ORDINARY_FURNITURE',
  is_active: true,
};

const EIGHT_ROWS = [
  'BP-BLUEPRINT-0749-001',
  'BP-BLUEPRINT-0750-001',
  'BP-BLUEPRINT-0751-001',
  'BP-BLUEPRINT-0752-001',
  'BP-BLUEPRINT-0753-001',
  'BP-BLUEPRINT-0754-001',
  'BP-BLUEPRINT-0755-001',
  'BP-BLUEPRINT-0756-001',
] as const;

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

/** A RELEASE/CONSUME names the reservation and its expected version only. */
const resolve = (
  intent: string,
  action: 'RELEASE' | 'CONSUME',
  reservationId: string,
  expectedStateVersion: number,
) =>
  reservation({
    intent_id: intent,
    action,
    itemId: undefined,
    quantity: undefined,
    unit: undefined,
    reason: undefined,
    reservationId,
    expectedStateVersion,
  });

function ledgerWithFake() {
  const db = createLedgerFake(FURNITURE);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'store_keeper', organization_id: SCHOOL },
    { role: 'admin', organization_id: SCHOOL },
  ]);
  return { db, ledger: new AssetStockLedgerService(db as never) };
}

const STALE = { response: { code: 'STOCK.RESERVATION.STALE' } };

describe('feature 59 asset stock row proofs (W15)', () => {
  it('BP-BLUEPRINT-0749-001 FR-016 NOT_PROVEN (LB-06 has not replaced the eight rows BP_GLOBAL_AC_001..012 PENDING cells, so no row may activate): AC-004 one intent per movement and AC-006 exact decimal hold, AC-011 signals stay deny-by-default', async () => {
    const { db, ledger } = ledgerWithFake();

    // BP-CAND-0754: receipt 10, two holds of 2, one release and issue 3.
    await ledger.appendMovement(KEEPER, movement({ intent_id: 'i-receipt' }));
    await ledger.applyReservation(
      KEEPER,
      reservation({ intent_id: 'i-hold-a' }),
    );
    await ledger.applyReservation(
      KEEPER,
      reservation({ intent_id: 'i-hold-b' }),
    );
    await ledger.applyReservation(
      KEEPER,
      resolve('i-release-a', 'RELEASE', 'res-1', 1),
    );
    await ledger.appendMovement(
      KEEPER,
      movement({ intent_id: 'i-issue', type: 'ISSUE', quantity: '-3' }),
    );

    const ids = db.stock_movements.rows.map((row) => row.intent_id);
    expect(ids).toEqual(['i-receipt', 'i-issue']);
    expect(new Set(ids).size).toBe(ids.length);
    expect(db.stock_movements.rows[0].organization_id).toBe(SCHOOL);
    expect(db.stock_movements.rows[0].tenant_id).toBe(TENANT);

    // Each hold is counted once; the release is not subtracted twice and the
    // issue never touches the reservation balance.
    expect(await ledger.getBalance(KEEPER, ITEM_ID)).toEqual({
      item_id: ITEM_ID,
      unit: 'box',
      on_hand: '7',
      in_transit: '0',
      quarantined: '0',
      committed: '2',
      available: '5',
    });

    // AC-004 / AC-006: a consume appends exactly one issue for the exact
    // negated decimal held, never a rounded float.
    const exact = ledgerWithFake();
    await exact.ledger.appendMovement(
      KEEPER,
      movement({ intent_id: 'x-receipt', quantity: '0.125' }),
    );
    await exact.ledger.applyReservation(
      KEEPER,
      reservation({ intent_id: 'x-hold', quantity: '0.125' }),
    );
    await exact.ledger.applyReservation(
      KEEPER,
      resolve('x-consume', 'CONSUME', 'res-1', 1),
    );
    const issued = exact.db.stock_movements.rows.map((row) => row.quantity);
    expect(issued).toHaveLength(2);
    expect(issued[1]).toBeInstanceOf(Prisma.Decimal);
    expect((issued[1] as Prisma.Decimal).toString()).toBe('-0.125');
    expect(exact.db.stock_movements.rows[1].intent_id).toBe('x-consume');

    // AC-011: each signal carries a runbook reference and an explicit
    // PENDING owner/threshold marker; no owner or threshold is invented.
    for (const signal of Object.values(ASSET_MODEL_SIGNALS)) {
      expect(signal.owner.startsWith('PENDING:')).toBe(true);
      expect(signal.threshold.startsWith('PENDING:')).toBe(true);
      expect(signal.runbook_ref).toContain('feature-59-asset-stock-model.md');
    }

    // Deny by default: the activation register has no APPLIES disposition for
    // any of the eight rows, so every one of them reads as blocked.
    for (const row of EIGHT_ROWS) {
      expect(rowActivationBlockers(row)).toBe('UNKNOWN_ROW');
    }
  });

  it('BP-BLUEPRINT-0754-001 FR-017 NOT_PROVEN (the append-only BEFORE UPDATE OR DELETE trigger and the no-UPDATE/DELETE grants live in supabase/ migrations, outside the backend mount): a reservation moves only HELD -> RELEASED or HELD -> CONSUMED by compare-and-set on state_version', async () => {
    const { db, ledger } = ledgerWithFake();
    await ledger.appendMovement(
      KEEPER,
      movement({ intent_id: 'seed', quantity: '10' }),
    );
    const seeded = db.stock_movements.rows.length;

    await ledger.applyReservation(KEEPER, reservation({ intent_id: 'h-1' }));
    await ledger.applyReservation(
      KEEPER,
      resolve('r-1', 'RELEASE', 'res-1', 1),
    );
    expect(db.stock_reservations.rows[0].state).toBe('RELEASED');
    expect(db.stock_reservations.rows[0].state_version).toBe(2);
    // A release appends no movement.
    expect(db.stock_movements.rows).toHaveLength(seeded);

    // A RELEASED reservation is terminal: no second transition, at any version.
    await expect(
      ledger.applyReservation(KEEPER, resolve('c-1', 'CONSUME', 'res-1', 2)),
    ).rejects.toMatchObject(STALE);
    await expect(
      ledger.applyReservation(KEEPER, resolve('r-2', 'RELEASE', 'res-1', 2)),
    ).rejects.toMatchObject(STALE);

    const fresh = ledgerWithFake();
    await fresh.ledger.appendMovement(
      KEEPER,
      movement({ intent_id: 'fresh-seed', quantity: '10' }),
    );
    await fresh.ledger.applyReservation(
      KEEPER,
      reservation({ intent_id: 'h-2' }),
    );
    // A stale expected version is refused and changes nothing.
    await expect(
      fresh.ledger.applyReservation(
        KEEPER,
        resolve('r-3', 'RELEASE', 'res-1', 2),
      ),
    ).rejects.toMatchObject(STALE);
    expect(fresh.db.stock_reservations.rows[0].state).toBe('HELD');
    expect(fresh.db.stock_reservations.rows[0].state_version).toBe(1);

    // A compare-and-set that loses the race (count 0) is refused, not assumed.
    fresh.db.stock_reservations.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      fresh.ledger.applyReservation(
        KEEPER,
        resolve('r-4', 'RELEASE', 'res-1', 1),
      ),
    ).rejects.toMatchObject(STALE);

    // In-mount append-only behaviour: the ledger row is only ever inserted,
    // never updated or deleted by the backend.
    const seededRows = fresh.db.stock_movements.rows.length;
    await fresh.ledger.appendMovement(
      KEEPER,
      movement({ intent_id: 'm-1', quantity: '10' }),
    );
    const appended = fresh.db.stock_movements.rows[seededRows];
    await fresh.ledger.appendMovement(
      KEEPER,
      movement({ intent_id: 'm-1', quantity: '10' }),
    );
    expect(fresh.db.stock_movements.rows).toHaveLength(seededRows + 1);
    expect(fresh.db.stock_movements.rows[seededRows]).toBe(appended);
    expect(fresh.db.stock_movements.updateMany).not.toHaveBeenCalled();

    // Single-counted: the same HELD reservation id contributes once.
    const reservations: EquationReservation[] = [
      { id: 'res-9', state: 'HELD', quantity: '2', unit: 'box' },
      { id: 'res-9', state: 'HELD', quantity: '2', unit: 'box' },
    ];
    const equation = deriveStockEquation(
      'box',
      [
        { bucket: 'ON_HAND', quantity: '10', unit: 'box' },
        { bucket: 'ON_HAND', quantity: '-3', unit: 'box' },
      ],
      reservations,
    );
    expect(equation.on_hand.toString()).toBe('7');
    expect(equation.committed.toString()).toBe('2');
    expect(equation.available.toString()).toBe('5');
    expect(equation.negative).toEqual([]);
  });
});
