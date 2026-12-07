import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { AdminTestDataController } from './admin-test-data.controller';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

describe('AdminTestDataController', () => {
  let controller: AdminTestDataController;
  let prisma: any;
  const mockUser = { userId: 'user-1', tenant_id: 'tenant-1' };
  const originalEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminTestDataController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            grades: { deleteMany: jest.fn() },
            grade_revisions: { count: jest.fn().mockResolvedValue(0) },
            attendance_entries: { deleteMany: jest.fn() },
            invoices: { deleteMany: jest.fn() },
            $transaction: jest.fn(),
          },
        },
      ],
    }).compile();
    controller = module.get(AdminTestDataController);
    prisma = module.get(PrismaService);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('refuses cleanup in production with a 403 and deletes nothing', async () => {
    process.env.NODE_ENV = 'production';
    await expect(controller.cleanupTestData(mockUser)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('cleans up in test, every delete predicated on the caller tenant', async () => {
    process.env.NODE_ENV = 'test';
    prisma.$transaction.mockResolvedValue([]);
    const result = await controller.cleanupTestData(mockUser);
    expect(result.success).toBe(true);
    const where = { where: { tenant_id: 'tenant-1' } };
    expect(prisma.grades.deleteMany).toHaveBeenCalledWith(where);
    expect(prisma.attendance_entries.deleteMany).toHaveBeenCalledWith(where);
    expect(prisma.invoices.deleteMany).toHaveBeenCalledWith(where);
  });

  it('refuses with GRADE_LOCKED when the tenant has append-only grade revisions', async () => {
    process.env.NODE_ENV = 'test';
    prisma.grade_revisions.count.mockResolvedValue(2);
    await expect(controller.cleanupTestData(mockUser)).rejects.toMatchObject({
      code: ErrorCode.GRADE_LOCKED,
    });
    expect(prisma.grade_revisions.count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.grades.deleteMany).not.toHaveBeenCalled();
  });

  it('throws a 500 without leaking detail when $transaction rejects', async () => {
    process.env.NODE_ENV = 'test';
    prisma.$transaction.mockRejectedValue(new Error('Constraint violation'));
    await expect(controller.cleanupTestData(mockUser)).rejects.toThrow(
      InternalServerErrorException,
    );
    await expect(controller.cleanupTestData(mockUser)).rejects.toThrow(
      'Test data cleanup failed',
    );
  });

  it.each([
    ['empty tenant_id', { userId: '', tenant_id: '' }],
    ['absent tenant_id', { userId: 'u1' }],
  ])('%s is refused with a 403 without deleting', async (_n, user) => {
    process.env.NODE_ENV = 'test';
    await expect(controller.cleanupTestData(user)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
