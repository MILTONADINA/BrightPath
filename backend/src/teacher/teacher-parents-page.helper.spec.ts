import { guardianPage } from './teacher-parents-page.helper';
import { PrismaService } from '../prisma/prisma.service';
import { stubDelegateMethod } from '../common/testing/stub-delegate-method.spec-helper';

describe('guardianPage', () => {
  it('reads nothing for an empty student set', async () => {
    const prisma = new PrismaService();
    const findMany = stubDelegateMethod(prisma.guardians, 'findMany');
    await expect(guardianPage(prisma, [], 'tenant-1', {})).resolves.toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('clamps an out-of-range limit to the 1..100 window', async () => {
    const prisma = new PrismaService();
    const findMany = stubDelegateMethod(
      prisma.guardians,
      'findMany',
    ).mockResolvedValue([]);
    await guardianPage(prisma, ['s1'], 'tenant-1', { limit: 5000 });
    await guardianPage(prisma, ['s1'], 'tenant-1', { limit: 0 });
    expect(findMany.mock.calls.map((c) => c[0]?.take)).toEqual([100, 1]);
  });
});
