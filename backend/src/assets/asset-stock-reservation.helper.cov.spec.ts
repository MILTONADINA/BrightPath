import { Prisma } from '@prisma/client';
import { UnprocessableEntityException } from '@nestjs/common';
import { applyStockReservation } from './asset-stock-reservation.helper';
import { lockStockItem } from './asset-stock-item.helper';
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
jest.mock('./asset-stock-reconciliation.helper', () => ({
  refreshStockProjection: jest.fn(),
}));

const ctx = {
  tenantId: 'tenant-1',
  scope: { tenantWide: false, organizationIds: ['sch'] },
} as AssetCapabilityContext;

function prisma() {
  const client = {
    stock_reservations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'res-1',
        ...data,
      })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    stock_movements: {
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'mov-1',
        ...data,
      })),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'aud' }) },
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation(
    async (cb: (tx: typeof client) => unknown) => cb(client),
  );
  return client;
}

describe('stock reservation uncovered branches', () => {
  it('refuses a hold that omits the item', async () => {
    await expect(
      applyStockReservation(
        prisma() as unknown as PrismaService,
        ctx,
        'actor',
        {
          action: 'HOLD',
          intent_id: 'idem-test-1',
        } as never,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(lockStockItem).not.toHaveBeenCalled();
  });

  it('refuses a hold that reuses an intent with a different body', async () => {
    const db = prisma();
    db.stock_reservations.findFirst.mockResolvedValue({
      id: 'res-1',
      intent_digest: 'other-digest',
    });
    await expect(
      applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
        action: 'HOLD',
        intent_id: 'idem-test-1',
        itemId: 'item-1',
        quantity: '1',
        unit: 'box',
        reason: 'set',
      } as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a hold of a non-positive quantity', async () => {
    await expect(
      applyStockReservation(
        prisma() as unknown as PrismaService,
        ctx,
        'actor',
        {
          action: 'HOLD',
          intent_id: 'idem-test-1',
          itemId: 'item-1',
          quantity: '0',
          unit: 'box',
          reason: 'set',
        } as never,
      ),
    ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
  });

  it('refuses a resolution intent bound to a different reservation', async () => {
    const db = prisma();
    db.stock_reservations.findFirst.mockImplementation(
      async ({ where }: { where: { resolution_intent_id?: string } }) => {
        if (where.resolution_intent_id)
          return { id: 'res-1', resolution_digest: 'other-digest' };
        return {
          id: 'res-1',
          item_id: 'item-1',
          state: 'HELD',
          state_version: 1,
          quantity: new Prisma.Decimal(1),
          unit: 'box',
        };
      },
    );
    await expect(
      applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
        action: 'RELEASE',
        intent_id: 'idem-test-1',
        reservationId: 'res-1',
        expectedStateVersion: 1,
      } as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a consume when on-hand stock cannot cover the hold', async () => {
    const db = prisma();
    db.stock_reservations.findFirst.mockImplementation(
      async ({ where }: { where: { id?: string } }) => {
        if (where.id) {
          return {
            id: 'res-1',
            item_id: 'item-1',
            state: 'HELD',
            state_version: 2,
            quantity: new Prisma.Decimal(5),
            unit: 'box',
          };
        }
        return null;
      },
    );
    (stockBalance as jest.Mock).mockResolvedValue({
      on_hand: new Prisma.Decimal(1),
    });
    await expect(
      applyStockReservation(db as unknown as PrismaService, ctx, 'actor', {
        action: 'CONSUME',
        intent_id: 'idem-test-1',
        reservationId: 'res-1',
        expectedStateVersion: 2,
      } as never),
    ).rejects.toMatchObject({ response: { code: 'STOCK.BALANCE.NEGATIVE' } });
    expect(db.stock_movements.create).not.toHaveBeenCalled();
  });
});
