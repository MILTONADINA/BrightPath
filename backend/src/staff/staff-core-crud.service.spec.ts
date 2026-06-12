import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StaffCoreCrudService', () => {
  let service: StaffCoreCrudService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffCoreCrudService,
        {
          provide: PrismaService,
          useValue: {
            staff: {
              count: jest.fn().mockResolvedValue(0),
              findMany: jest.fn().mockResolvedValue([]),
              findFirst: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
              deleteMany: jest.fn(),
              delete: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get(StaffCoreCrudService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('remove (soft-delete)', () => {
    it('tombstones the row by setting deleted_at and never hard-deletes', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1');

      // Regression: a HARD delete would cascade-wipe dependent HR/payroll rows.
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
      expect(prisma.staff.delete).not.toHaveBeenCalled();

      expect(prisma.staff.updateMany).toHaveBeenCalledTimes(1);
      const arg = prisma.staff.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'staff-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
      expect(arg.data.deleted_at).toBeInstanceOf(Date);
    });

    it('resolves the target with a tenant-scoped, not-already-deleted findFirst', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1');

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      });
    });

    it('throws (no existence leak) when the staff row is missing or already deleted', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(service.remove('staff-x', 't-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('reads filter out soft-deleted rows', () => {
    it('findOne scopes by tenant and deleted_at: null', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await service.findOne('staff-1', 't-1');

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
        include: { users: true, profiles: true },
      });
    });

    it('findAll excludes soft-deleted staff from the list and count', async () => {
      await service.findAll({ tenantId: 't-1', page: 1, limit: 50 });

      const findManyWhere = prisma.staff.findMany.mock.calls[0][0].where;
      expect(findManyWhere).toMatchObject({
        tenant_id: 't-1',
        deleted_at: null,
      });
      const countWhere = prisma.staff.count.mock.calls[0][0].where;
      expect(countWhere).toMatchObject({ tenant_id: 't-1', deleted_at: null });
    });

    it('getStats counts only non-deleted staff', async () => {
      await service.getStats('t-1');

      // Every count() call must carry the deleted_at: null base filter.
      for (const call of prisma.staff.count.mock.calls) {
        expect(call[0].where).toMatchObject({
          tenant_id: 't-1',
          deleted_at: null,
        });
      }
    });
  });

  describe('update', () => {
    it('rejects updating a soft-deleted or cross-tenant row', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update('staff-1', 't-1', { designation: 'HOD' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.staff.update).not.toHaveBeenCalled();
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      });
    });
  });
});
