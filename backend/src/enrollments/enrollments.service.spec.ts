import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('EnrollmentsService', () => {
  let service: EnrollmentsService;

  const mockPrismaService = {
    student_enrollments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    class_sections: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnrollmentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<EnrollmentsService>(EnrollmentsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return enrollments for a tenant', async () => {
      const mockEnrollments = [
        {
          id: 'enroll-1',
          tenant_id: 'tenant-1',
          student_id: 'student-1',
          status: 'enrolled',
          students: { id: 'student-1', first_name: 'John', last_name: 'Doe', admission_number: 'ADM001' },
          class_sections: { id: 'class-1', name: 'Form 1A', grade_levels: { id: 'grade-1', name: 'Form 1' } },
        },
      ];
      mockPrismaService.student_enrollments.findMany.mockResolvedValue(mockEnrollments);
      mockPrismaService.student_enrollments.count.mockResolvedValue(1);

      const result = await service.findAll('tenant-1');

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(mockPrismaService.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });

    it('should apply class section filter when provided', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', { classSectionId: 'class-1' });

      expect(mockPrismaService.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', class_section_id: 'class-1' },
        }),
      );
    });

    it('should apply status filter when provided', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', { status: 'withdrawn' });

      expect(mockPrismaService.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', status: 'withdrawn' },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return an enrollment by id and tenant', async () => {
      const mockEnrollment = {
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        student_id: 'student-1',
        status: 'enrolled',
      };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(mockEnrollment);

      const result = await service.findOne('tenant-1', 'enroll-1');

      expect(result).toEqual(mockEnrollment);
      expect(mockPrismaService.student_enrollments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'enroll-1', tenant_id: 'tenant-1' } }),
      );
    });

    it('should throw NotFoundException when enrollment not found', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      await expect(service.findOne('tenant-1', 'nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new enrollment with status enrolled', async () => {
      const createData = {
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      };
      const mockCreated = { id: 'enroll-1', ...createData, status: 'enrolled' };
      mockPrismaService.student_enrollments.create.mockResolvedValue(mockCreated);

      const result = await service.create(createData);

      expect(result.status).toBe('enrolled');
      expect(mockPrismaService.student_enrollments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'enrolled', tenant_id: 'tenant-1' }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update enrollment status after verifying ownership', async () => {
      const mockEnrollment = { id: 'enroll-1', tenant_id: 'tenant-1', status: 'enrolled' };
      const mockUpdated = { ...mockEnrollment, status: 'withdrawn' };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(mockEnrollment);
      mockPrismaService.student_enrollments.update.mockResolvedValue(mockUpdated);

      const result = await service.update('tenant-1', 'enroll-1', { status: 'withdrawn' });

      expect(result.status).toBe('withdrawn');
    });

    it('should throw NotFoundException when updating enrollment from different tenant', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      await expect(service.update('tenant-2', 'enroll-1', { status: 'withdrawn' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('delete', () => {
    it('should delete an enrollment after verifying ownership', async () => {
      const mockEnrollment = { id: 'enroll-1', tenant_id: 'tenant-1' };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(mockEnrollment);
      mockPrismaService.student_enrollments.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.delete('tenant-1', 'enroll-1');

      expect(result.count).toBe(1);
      expect(mockPrismaService.student_enrollments.deleteMany).toHaveBeenCalledWith({
        where: { id: 'enroll-1', tenant_id: 'tenant-1' },
      });
    });
  });

  describe('withdraw', () => {
    it('should set status to withdrawn with reason', async () => {
      const mockEnrollment = { id: 'enroll-1', tenant_id: 'tenant-1', status: 'enrolled' };
      const mockWithdrawn = { ...mockEnrollment, status: 'withdrawn' };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(mockEnrollment);
      mockPrismaService.student_enrollments.update.mockResolvedValue(mockWithdrawn);

      const result = await service.withdraw('tenant-1', 'enroll-1', 'Family relocated');

      expect(result.status).toBe('withdrawn');
      expect(mockPrismaService.student_enrollments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'withdrawn' }),
        }),
      );
    });
  });

  describe('getStats', () => {
    it('should return enrollment stats for a tenant', async () => {
      mockPrismaService.student_enrollments.count
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(80)  // active
        .mockResolvedValueOnce(10); // withdrawn

      const result = await service.getStats('tenant-1');

      expect(result).toEqual({ total: 100, active: 80, withdrawn: 10 });
    });

    it('should filter stats by academic year when provided', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      await service.getStats('tenant-1', 'year-1');

      expect(mockPrismaService.student_enrollments.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'year-1' }),
        }),
      );
    });
  });

  describe('bulkEnroll', () => {
    it('should create multiple enrollments at once', async () => {
      const enrollments = [
        {
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
        {
          student_id: 'student-2',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
      ];
      mockPrismaService.student_enrollments.createMany.mockResolvedValue({ count: 2 });

      const result = await service.bulkEnroll(enrollments);

      expect(result.count).toBe(2);
      expect(mockPrismaService.student_enrollments.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ status: 'enrolled' }),
          ]),
        }),
      );
    });
  });
});
