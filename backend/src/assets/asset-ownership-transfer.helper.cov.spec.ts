import { executeOwnershipApproval } from './asset-ownership-transfer.helper';
import type { PrismaService } from '../prisma/prisma.service';

describe('ownership approval intent mismatch', () => {
  it('refuses an intent already bound to another request', async () => {
    const prisma = {
      asset_ownership_transactions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'tx-1', request_id: 'other-req' }),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      async (cb: (tx: typeof prisma) => unknown) => cb(prisma),
    );
    await expect(
      executeOwnershipApproval(
        prisma as unknown as PrismaService,
        'tenant-1',
        'actor',
        'req-1',
        'idem-test-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });
});
