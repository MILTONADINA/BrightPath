import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';

describe('AttendanceMarkableClassesService', () => {
  it('does not turn a read failure into an empty class list', async () => {
    const prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      classes: {
        findMany: jest.fn().mockRejectedValue(new Error('db down')),
      },
    };
    const service = new AttendanceMarkableClassesService(prisma as never);
    await expect(
      service.findPage('user-1', 'tenant-1', [], 1, 20),
    ).rejects.toThrow('db down');
  });
});
