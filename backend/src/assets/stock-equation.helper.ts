import { Prisma } from '@prisma/client';

/**
 * FR-009/FR-011/FR-017 (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001): the pure
 * stock equation, free of any database.
 *
 *   on_hand     = signed sum of ON_HAND movements
 *   in_transit  = signed sum of IN_TRANSIT movements
 *   quarantined = signed sum of QUARANTINED movements
 *   committed   = sum of HELD reservations, each reservation counted once
 *   available   = on_hand - committed
 *
 * Buckets never mix. A reservation id seen twice (a replay, a duplicated read)
 * contributes once. A RELEASED or CONSUMED reservation contributes nothing to
 * committed; consumption is visible only through its own ISSUE movement. Units
 * never mix: every input must carry the item's one unit. No figure is ever
 * negative: a negative result is reported, never clamped, so the caller
 * refuses rather than storing it.
 */
export interface EquationMovement {
  bucket: string;
  quantity: Prisma.Decimal | string;
  unit: string;
}

export interface EquationReservation {
  id: string;
  state: string;
  quantity: Prisma.Decimal | string;
  unit: string;
}

export interface StockEquationResult {
  unit: string;
  on_hand: Prisma.Decimal;
  in_transit: Prisma.Decimal;
  quarantined: Prisma.Decimal;
  committed: Prisma.Decimal;
  available: Prisma.Decimal;
  /** Names of figures that came out below zero (empty when the ledger is sound). */
  negative: string[];
}

export class StockEquationUnitError extends Error {
  constructor(expected: string, found: string) {
    super(`Stock in ${expected} cannot be mixed with ${found}`);
    this.name = 'StockEquationUnitError';
  }
}

const BUCKETS = ['ON_HAND', 'IN_TRANSIT', 'QUARANTINED'] as const;

function dec(value: Prisma.Decimal | string): Prisma.Decimal {
  return value instanceof Prisma.Decimal ? value : new Prisma.Decimal(value);
}

export function deriveStockEquation(
  unit: string,
  movements: readonly EquationMovement[],
  reservations: readonly EquationReservation[],
): StockEquationResult {
  const sums = new Map<string, Prisma.Decimal>(
    BUCKETS.map((b) => [b, new Prisma.Decimal(0)]),
  );
  for (const m of movements) {
    if (m.unit !== unit) throw new StockEquationUnitError(unit, m.unit);
    const current = sums.get(m.bucket);
    if (!current) throw new Error(`Unknown stock bucket ${m.bucket}`);
    sums.set(m.bucket, current.plus(dec(m.quantity)));
  }
  const seen = new Set<string>();
  let committed = new Prisma.Decimal(0);
  for (const r of reservations) {
    if (r.unit !== unit) throw new StockEquationUnitError(unit, r.unit);
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    if (r.state === 'HELD') committed = committed.plus(dec(r.quantity));
  }
  const onHand = sums.get('ON_HAND') as Prisma.Decimal;
  const result = {
    unit,
    on_hand: onHand,
    in_transit: sums.get('IN_TRANSIT') as Prisma.Decimal,
    quarantined: sums.get('QUARANTINED') as Prisma.Decimal,
    committed,
    available: onHand.minus(committed),
  };
  const negative = (
    ['on_hand', 'in_transit', 'quarantined', 'committed', 'available'] as const
  ).filter((k) => result[k].isNegative());
  return { ...result, negative };
}

/** Exact-string projection of an equation result for API responses. */
export function stockEquationStrings(result: StockEquationResult) {
  return {
    unit: result.unit,
    on_hand: result.on_hand.toString(),
    in_transit: result.in_transit.toString(),
    quarantined: result.quarantined.toString(),
    committed: result.committed.toString(),
    available: result.available.toString(),
  };
}
