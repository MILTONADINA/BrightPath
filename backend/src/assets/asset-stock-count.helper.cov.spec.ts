import { Prisma } from '@prisma/client';
import { approveStockCorrection } from './asset-stock-count.helper';
import type { AssetCapabilityContext } from './asset-capability.helper';
import type { PrismaService } from '../prisma/prisma.service';

jest.mock('./asset-stock-item.helper', () => ({
  lockStockItem: jest.fn(async () => ({
    id: 'item-1',
    organization_id: 'sch',
    unit: 'box',
  })),
  assertStockItemOperable: jest.fn(),
}));

const ctx = {
  tenantId: 'tenant-1',
  scope: { tenantWide: false, organizationIds: ['sch'] },
} as AssetCapabilityContext;

describe('stock correction intent replay mismatch', () => {
  it('refuses an intent already bound to a different correction', async () => {
    const tx = {
      stock_variances: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'v',
          item_id: 'item-1',
          quantity: new Prisma.Decimal(1),
        }),
      },
      stock_corrections: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'c', intent_digest: 'other' }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    await expect(
      approveStockCorrection(
        prisma as unknown as PrismaService,
        ctx,
        'approver',
        'v',
        { intent_id: 'idem-test-1' } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });
});

describe('stock correction already-corrected probe', () => {
  it('looks for a prior correction only inside the principal tenant', async () => {
    const tx = {
      stock_variances: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'v',
          item_id: 'item-1',
          opened_by: 'keeper',
          quantity: new Prisma.Decimal(1),
        }),
      },
      stock_corrections: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'c-existing' }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    await expect(
      approveStockCorrection(
        prisma as unknown as PrismaService,
        ctx,
        'approver',
        'v',
        { intent_id: 'idem-test-2' } as never,
      ),
    ).rejects.toThrow('already corrected');
    expect(tx.stock_corrections.findFirst.mock.calls[1][0]).toEqual({
      where: { tenant_id: 'tenant-1', variance_id: 'v' },
    });
  });
});
