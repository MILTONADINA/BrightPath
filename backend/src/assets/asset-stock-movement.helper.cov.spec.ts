import { appendStockMovementAtomic } from './asset-stock-movement.helper';
import { stockMovementDigest } from './asset-stock-digest.helper';
import type { AssetCapabilityContext } from './asset-capability.helper';
import type { PrismaService } from '../prisma/prisma.service';

const ctx = {
  tenantId: 'tenant-1',
  scope: { tenantWide: false, organizationIds: ['sch'] },
} as AssetCapabilityContext;
const dto = {
  intent_id: 'idem-test-1',
  itemId: 'item-1',
  type: 'RECEIPT',
  quantity: '4',
  unit: 'box',
  reason: 'in',
};

function prisma(winner: unknown) {
  return {
    $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    stock_movements: { findFirst: jest.fn().mockResolvedValue(winner) },
  };
}

describe('stock movement unique-race branches', () => {
  it('rethrows a unique violation when no winner row exists', async () => {
    const db = prisma(null);
    await expect(
      appendStockMovementAtomic(
        db as unknown as PrismaService,
        ctx,
        'actor',
        dto as never,
      ),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(db.stock_movements.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', intent_id: 'idem-test-1' },
    });
  });

  it('refuses the winner when its digest differs', async () => {
    const db = prisma({ id: 'm', intent_digest: 'other' });
    await expect(
      appendStockMovementAtomic(
        db as unknown as PrismaService,
        ctx,
        'actor',
        dto as never,
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('returns the winning movement when the digest matches', async () => {
    const digest = stockMovementDigest(dto as never);
    const winner = { id: 'm-win', intent_digest: digest };
    const db = prisma(winner);
    await expect(
      appendStockMovementAtomic(
        db as unknown as PrismaService,
        ctx,
        'actor',
        dto as never,
      ),
    ).resolves.toEqual({ movement: winner, replayed: true });
  });
});
