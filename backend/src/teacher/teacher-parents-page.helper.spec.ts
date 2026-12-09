import { guardianPage } from './teacher-parents-page.helper';

describe('guardianPage', () => {
  it('reads nothing for an empty student set', async () => {
    const findMany = jest.fn();
    const prisma = { guardians: { findMany } } as never;
    await expect(guardianPage(prisma, [], 'tenant-1', {})).resolves.toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('clamps an out-of-range limit to the 1..100 window', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { guardians: { findMany } } as never;
    await guardianPage(prisma, ['s1'], 'tenant-1', { limit: 5000 });
    await guardianPage(prisma, ['s1'], 'tenant-1', { limit: 0 });
    expect(findMany.mock.calls.map((c) => c[0].take)).toEqual([100, 1]);
  });
});
