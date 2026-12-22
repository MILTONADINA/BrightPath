import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { applyStockReservation } from './asset-stock-reservation.helper';
import { stockBalance } from './asset-stock-balance.helper';
import type { AssetCapabilityContext } from './asset-capability.helper';
import type { PrismaService } from '../prisma/prisma.service';

jest.mock('./asset-stock-item.helper', () => ({
  lockStockItem: jest.fn(async () => ({
    id: 'item-1',
    organization_id: 'sch',
    unit: 'box',
    asset_class_code: 'ORDINARY_FURNITURE',
  })),
  assertStockItemOperable: jest.fn(),
}));
jest.mock('./asset-stock-balance.helper', () => {
  const actual = jest.requireActual('./asset-stock-balance.helper');
  return { ...actual, stockBalance: jest.fn() };
});
// The expiry rule has its own spec (asset-stock-expiry.helper.spec.ts).
jest.mock('./asset-stock-expiry.helper', () => ({
  assertNotIssuingExpiredStock: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./asset-stock-reconciliation.helper', () => ({
  refreshStockProjection: jest.fn(),
}));

const ctx = {
  tenantId: 'tenant-1',
  scope: { tenantWide: false, organizationIds: ['sch'] },
} as AssetCapabilityContext;

interface Row {
  id: string;
  item_id: string;
  state: string;
  state_version: number;
  quantity: Prisma.Decimal;
  unit: string;
  [k: string]: unknown;
}

/** Stateful fake: updateMany honours the where clause like the database. */
function fake(initial: Row) {
  const row: Row = { ...initial };
  const client = {
    row,
    stock_reservations: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          if (where.resolution_intent_id) return null;
          return where.id === row.id ? { ...row } : null;
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          if (
            where.id !== row.id ||
            where.state !== row.state ||
            where.state_version !== row.state_version
          ) {
            return { count: 0 };
          }
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    },
    stock_movements: {
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'mov-1',
        ...data,
      })),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'aud' }) },
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation(
    async (cb: (tx: typeof client) => unknown) => cb(client),
  );
  return client;
}

const held = (version = 1): Row => ({
  id: 'res-1',
  item_id: 'item-1',
  state: 'HELD',
  state_version: version,
  quantity: new Prisma.Decimal('2'),
  unit: 'box',
});

const call = (
  db: ReturnType<typeof fake>,
  action: string,
  intent: string,
  version: number,
) =>
  applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
    action,
    intent_id: intent,
    reservationId: 'res-1',
    expectedStateVersion: version,
  } as never);

const STALE = { response: { code: 'STOCK.RESERVATION.STALE' } };

describe('BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0755-001 FR-017 reservation compare-and-set in the real helper', () => {
  beforeEach(() => {
    (stockBalance as jest.Mock).mockResolvedValue({
      on_hand: new Prisma.Decimal('10'),
    });
  });

  it('moves HELD to RELEASED and bumps state_version by 1', async () => {
    const db = fake(held(3));
    const out = await call(db, 'RELEASE', 'idem-test-1', 3);
    expect(out.replayed).toBe(false);
    expect(db.row.state).toBe('RELEASED');
    expect(db.row.state_version).toBe(4);
    expect(db.stock_movements.create).not.toHaveBeenCalled();
  });

  it('moves HELD to CONSUMED, bumps state_version by 1 and appends one issue', async () => {
    const db = fake(held(1));
    await call(db, 'CONSUME', 'idem-test-2', 1);
    expect(db.row.state).toBe('CONSUMED');
    expect(db.row.state_version).toBe(2);
    expect(db.stock_movements.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a second transition of the same reservation with STOCK.RESERVATION.STALE', async () => {
    const db = fake(held(1));
    await call(db, 'RELEASE', 'idem-test-1', 1);
    await expect(call(db, 'CONSUME', 'idem-test-2', 2)).rejects.toMatchObject(
      STALE,
    );
    await expect(call(db, 'RELEASE', 'idem-test-3', 2)).rejects.toMatchObject(
      STALE,
    );
    expect(db.row.state).toBe('RELEASED');
    expect(db.row.state_version).toBe(2);
    expect(db.stock_movements.create).not.toHaveBeenCalled();
  });

  it('refuses a stale state_version with STOCK.RESERVATION.STALE and changes nothing', async () => {
    const db = fake(held(5));
    await expect(call(db, 'RELEASE', 'idem-test-1', 4)).rejects.toMatchObject(
      STALE,
    );
    await expect(call(db, 'CONSUME', 'idem-test-2', 6)).rejects.toMatchObject(
      STALE,
    );
    expect(db.row.state).toBe('HELD');
    expect(db.row.state_version).toBe(5);
  });

  it('refuses a non-HELD state even at the matching version', async () => {
    const db = fake({ ...held(2), state: 'CONSUMED' });
    await expect(call(db, 'RELEASE', 'idem-test-1', 2)).rejects.toMatchObject(
      STALE,
    );
    expect(db.stock_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('refuses when the compare-and-set loses the race (count 0)', async () => {
    const db = fake(held(1));
    db.stock_reservations.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(call(db, 'RELEASE', 'idem-test-1', 1)).rejects.toMatchObject(
      STALE,
    );
  });

  // The append-only trigger and the UPDATE/DELETE grant revocation are SQL, so
  // they are proved where the repository files are present:
  // fr-017-append-only-db.repo-contract.test.ts applies the checked-in
  // migrations to an in-process PostgreSQL and watches UPDATE, DELETE and
  // TRUNCATE refuse.
});
