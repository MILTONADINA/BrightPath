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
        findFirst: jest
          .fn()
          .mockResolvedValue({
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
