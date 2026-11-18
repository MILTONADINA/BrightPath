import { NotFoundException } from '@nestjs/common';
import { deleteActivityLocked } from './activities-delete.helper';

describe('deleteActivityLocked', () => {
  it('404s when the locked row is missing', async () => {
    const prisma = {
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ $queryRaw: jest.fn().mockResolvedValue([]) }),
      ),
    };
    await expect(deleteActivityLocked(prisma as never, 'activity-1', 'tenant-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
