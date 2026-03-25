import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { HodService } from './hod.service';
import { PrismaService } from '../prisma/prisma.service';

describe('HodService', () => {
  let service: HodService;

  const mockPrismaService = {
    departments: {
      findFirst: jest.fn(),
    },
    staff: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    department_delegations: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    subjects: {
      findMany: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    announcements: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HodService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<HodService>(HodService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findHodDepartment', () => {
    it('should return department where staff is HOD', async () => {
      const mockDept = { id: 'dept-1', name: 'Mathematics', head_of_department_id: 'staff-1' };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);

      const result = await service.findHodDepartment('staff-1', 'tenant-1');

      expect(result).toEqual(mockDept);
      expect(mockPrismaService.departments.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', head_of_department_id: 'staff-1' },
      });
    });

    it('should return null when staff is not an HOD', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      const result = await service.findHodDepartment('staff-2', 'tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('findDepartmentById', () => {
    it('should return department when found', async () => {
      const mockDept = { id: 'dept-1', name: 'Sciences', tenant_id: 'tenant-1' };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);

      const result = await service.findDepartmentById('dept-1', 'tenant-1');

      expect(result).toEqual(mockDept);
    });

    it('should throw NotFoundException when department not found', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(service.findDepartmentById('nonexistent', 'tenant-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findDepartmentStaff', () => {
    it('should return staff members in the department', async () => {
      const mockDept = { id: 'dept-1', name: 'Mathematics', tenant_id: 'tenant-1' };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.staff.findMany.mockResolvedValue([
        { id: 'staff-1', profiles: { full_name: 'Mr. Smith', email: 'smith@school.edu' } },
        { id: 'staff-2', profiles: { full_name: 'Ms. Jones', email: 'jones@school.edu' } },
      ]);

      const result = await service.findDepartmentStaff('dept-1', 'tenant-1');

      expect(result).toHaveLength(2);
      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', department: 'Mathematics' },
        }),
      );
    });
  });

  describe('createDelegation', () => {
    it('should create a department delegation', async () => {
      const delegationData = {
        department_id: 'dept-1',
        delegated_to_staff_id: 'staff-2',
        tenant_id: 'tenant-1',
        start_date: new Date(),
        is_active: true,
      };
      const mockDelegation = { id: 'deleg-1', ...delegationData };
      mockPrismaService.department_delegations.create.mockResolvedValue(mockDelegation);

      const result = await service.createDelegation(delegationData as any);

      expect(result.id).toBe('deleg-1');
      expect(mockPrismaService.department_delegations.create).toHaveBeenCalledWith({
        data: delegationData,
      });
    });
  });

  describe('revokeDelegation', () => {
    it('should set delegation inactive and set end date', async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue({
        id: 'deleg-1',
        tenant_id: 'tenant-1',
        is_active: true,
      });
      mockPrismaService.department_delegations.update.mockResolvedValue({
        id: 'deleg-1',
        is_active: false,
      });

      const result = await service.revokeDelegation('deleg-1', 'tenant-1');

      expect(result.is_active).toBe(false);
      expect(mockPrismaService.department_delegations.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ is_active: false }),
        }),
      );
    });

    it('should throw NotFoundException when delegation not found for tenant', async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue(null);

      await expect(service.revokeDelegation('nonexistent', 'tenant-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('verifyGrades', () => {
    it('should mark grades as verified', async () => {
      mockPrismaService.grades.updateMany.mockResolvedValue({ count: 3 });

      const result = await service.verifyGrades(['grade-1', 'grade-2', 'grade-3'], 'staff-1', 'tenant-1');

      expect(result.count).toBe(3);
      expect(mockPrismaService.grades.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['grade-1', 'grade-2', 'grade-3'] }, tenant_id: 'tenant-1' },
        data: expect.objectContaining({ verified_by: 'staff-1' }),
      });
    });
  });

  describe('getStats', () => {
    it('should return comprehensive department statistics', async () => {
      const mockDept = { id: 'dept-1', name: 'Mathematics', tenant_id: 'tenant-1' };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.staff.count.mockResolvedValue(8);
      mockPrismaService.department_delegations.count.mockResolvedValue(1);
      mockPrismaService.grades.count.mockResolvedValue(15);

      const result = await service.getStats('dept-1', 'tenant-1');

      expect(result.departmentName).toBe('Mathematics');
      expect(result.staffCount).toBe(8);
      expect(result.activeDelegations).toBe(1);
      expect(result.pendingGrades).toBe(15);
    });

    it('should throw NotFoundException when department not found in tenant', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(service.getStats('nonexistent', 'tenant-1')).rejects.toThrow(NotFoundException);
    });
  });
});
