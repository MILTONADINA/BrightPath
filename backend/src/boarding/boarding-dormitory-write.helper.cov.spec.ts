import { NotFoundException } from '@nestjs/common';
import { updateDormitoryWithLockedWardens } from './boarding-dormitory-write.helper';

jest.mock('./boarding-dormitory-warden.helper', () => ({
  assertDormitoryWardensInTenant: jest.fn(async () => undefined),
}));

describe('updateDormitoryWithLockedWardens', () => {
  const scope = { tenantWide: true, organizationIds: [] as string[] };

  function prisma(locked: Array<{ id: string }>, count: number) {
    const tx = {
      $queryRaw: jest.fn(async () => locked),
      dormitories: {
        updateMany: jest.fn(async () => ({ count })),
        findFirst: jest.fn(async () => ({ id: 'dorm-1' })),
      },
    };
    return {
      tx,
      prisma: {
        $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
      },
    };
  }

  it('answers not found when the dormitory lock misses', async () => {
    const fake = prisma([], 0);
    await expect(
      updateDormitoryWithLockedWardens(
        fake.prisma as never,
        'dorm-1',
        'tenant-1',
        { name: 'North' },
        scope,
        'school-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fake.tx.dormitories.updateMany).not.toHaveBeenCalled();
  });

  it('answers not found when the scoped update matches no row', async () => {
    const fake = prisma([{ id: 'dorm-1' }], 0);
    await expect(
      updateDormitoryWithLockedWardens(
        fake.prisma as never,
        'dorm-1',
        'tenant-1',
        { name: 'North' },
        scope,
        'school-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
