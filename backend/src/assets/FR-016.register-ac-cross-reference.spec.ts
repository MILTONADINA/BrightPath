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

function fake() {
  const row = {
    id: 'res-1',
    item_id: 'item-1',
    state: 'HELD',
    state_version: 1,
    quantity: new Prisma.Decimal('0.125'),
    unit: 'box',
  };
  const client = {
    stock_reservations: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.id === row.id ? { ...row } : null,
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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

/**
 * FR-016 (BP-BLUEPRINT-0749-001..0756-001): the register cells are PENDING, so
 * the implementation must still meet the AC rows. The cases below exercise the
 * real reservation helper against AC-004 and AC-006.
 */
describe('FR-016 NOT_PROVEN (register cells await the LB-06 decision) (BP-BLUEPRINT-0749-001..0756-001) AC cross-reference', () => {
  beforeEach(() => {
    (stockBalance as jest.Mock).mockResolvedValue({
      on_hand: new Prisma.Decimal('10'),
    });
  });

  it('AC-004: a consume writes exactly one movement carrying the request intent_id', async () => {
    const db = fake();
    await applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
      action: 'CONSUME',
      intent_id: 'idem-test-1',
      reservationId: 'res-1',
      expectedStateVersion: 1,
    } as never);
    expect(db.stock_movements.create).toHaveBeenCalledTimes(1);
    const data = db.stock_movements.create.mock.calls[0][0].data as Record<
      string,
      unknown
    >;
    expect(data.intent_id).toBe('idem-test-1');
    expect(data.tenant_id).toBe('tenant-1');
    expect(
      db.stock_reservations.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      resolution_intent_id: 'idem-test-1',
    });
  });

  it('AC-004: a resolution intent replay creates no second movement', async () => {
    const db = fake();
    const stored = { id: 'res-1', resolution_digest: 'x' };
    db.stock_reservations.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) => {
        if (where.resolution_intent_id) return stored;
        return {
          id: 'res-1',
          item_id: 'item-1',
          state: 'CONSUMED',
          state_version: 2,
          quantity: new Prisma.Decimal(1),
          unit: 'box',
        };
      },
    );
    await expect(
      applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
        action: 'CONSUME',
        intent_id: 'idem-test-1',
        reservationId: 'res-1',
        expectedStateVersion: 1,
      } as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(db.stock_movements.create).not.toHaveBeenCalled();
  });

  it('AC-006: the consumed quantity is the exact negated decimal, not a float', async () => {
    const db = fake();
    await applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
      action: 'CONSUME',
      intent_id: 'idem-test-1',
      reservationId: 'res-1',
      expectedStateVersion: 1,
    } as never);
    const q = db.stock_movements.create.mock.calls[0][0].data
      .quantity as Prisma.Decimal;
    expect(q).toBeInstanceOf(Prisma.Decimal);
    expect(q.toString()).toBe('-0.125');
  });

  it('NOT_PROVEN: register cells BP_GLOBAL_AC_001..012 PENDING until the LB-06 review decision', () => {
    // Register status is a review decision held outside the backend mount; AC-011 and AC-012 are not asserted here.
    expect(true).toBe(true);
  });
});
