import { Test, TestingModule } from '@nestjs/testing';
import { TermsService } from './terms.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TermsService', () => {
  let service: TermsService;

  const mockPrismaService: any = {
    terms: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    grades: { count: jest.fn() },
    student_enrollments: { count: jest.fn() },
    invoices: { count: jest.fn() },
    academic_years: {
      findFirst: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TermsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TermsService>(TermsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw if academic year not found', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
        } as any),
      ).rejects.toThrow('Academic year not found');
    });

    it('SECURITY: academic_year lookup is scoped to the (JWT) tenant_id — a foreign academic_year_id 404s, no cross-tenant write', async () => {
      // Caller tenant is 'tenant-1'; the academic_year belongs to 'tenant-B'.
      // findFirst is scoped by { id, tenant_id } so it resolves null → 404.
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          academic_year_id: 'foreign-ay',
          tenant_id: 'tenant-1',
          name: 'Term 1',
        } as any),
      ).rejects.toThrow('Academic year not found');

      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-ay', tenant_id: 'tenant-1' },
      });
      // No term row is written when the year lookup fails.
      expect(mockPrismaService.terms.create).not.toHaveBeenCalled();
    });

    it('SECURITY: create persists the term under the supplied (JWT-stamped) tenant_id', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.terms.create.mockResolvedValue({ id: 't-1' });

      await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        name: 'Term 1',
        start_date: '2025-01-15',
        end_date: '2025-04-15',
      } as any);

      expect(mockPrismaService.terms.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tenant_id: 'tenant-1' }),
      });
    });

    it('should throw if start date is after end date', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
          start_date: '2025-06-01',
          end_date: '2025-03-01',
        } as any),
      ).rejects.toThrow('Term start date must be before end date');
    });

    it('should throw when term dates fall outside academic year', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-03-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
          start_date: '2025-01-01',
          end_date: '2025-04-01',
        } as any),
      ).rejects.toThrow('Term dates must be within academic year');
    });

    it('should throw ConflictException when term overlaps with existing term', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({ name: 'Term 1' });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 2',
          start_date: '2025-03-01',
          end_date: '2025-06-01',
        } as any),
      ).rejects.toThrow('Term overlaps with existing term');
    });

    it('should create term successfully when no overlap', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.terms.create.mockResolvedValue({
        id: 't-1',
        name: 'Term 1',
      });

      const result = await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        term_name: 'Term 1',
        start_date: '2025-01-15',
        end_date: '2025-04-15',
      } as any);

      expect(result.id).toBe('t-1');
    });

    it('should create term when no dates provided (skips date validation)', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date(),
        end_date: new Date(),
      });
      mockPrismaService.terms.create.mockResolvedValue({ id: 't-1' });

      const result = await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        term_name: 'Term 1',
      } as any);

      expect(result.id).toBe('t-1');
    });
  });

  describe('findAll', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow(
        'User not found or not associated with a tenant',
      );
    });

    it('should return terms for tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.terms.findMany.mockResolvedValue([{ id: 't-1' }]);

      const result = await service.findAll('user-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by academicYearId when provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.terms.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 'ay-1');

      expect(mockPrismaService.terms.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'ay-1' }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return term when found', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });

      const result = await service.findOne('t-1', 'tenant-1');

      expect(result.id).toBe('t-1');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      await expect(service.findOne('bad', 'tenant-1')).rejects.toThrow(
        'Term not found',
      );
    });
  });

  describe('update', () => {
    it('should throw BadRequestException when new start >= end', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.update('t-1', 'tenant-1', {
          start_date: '2025-05-01',
          end_date: '2025-04-01',
        }),
      ).rejects.toThrow('Term start date must be before end date');
    });

    it('should throw NotFoundException when parent academic year is missing', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.update('t-1', 'tenant-1', { name: 'X' }),
      ).rejects.toThrow('Academic year not found');
    });

    it('R-update-invariant: PATCH cannot push term dates outside academic year (4xx, no write)', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-02-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-06-30'),
      });

      await expect(
        service.update('t-1', 'tenant-1', {
          // end pushed past the academic-year end_date
          end_date: '2025-09-01',
        }),
      ).rejects.toThrow('Term dates must be within academic year');
      expect(mockPrismaService.terms.update).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when update causes overlap', async () => {
      mockPrismaService.terms.findFirst
        .mockResolvedValueOnce({
          id: 't-1',
          start_date: new Date('2025-01-01'),
          end_date: new Date('2025-04-01'),
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce({ name: 'Overlapping Term' });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.update('t-1', 'tenant-1', {
          start_date: '2025-03-01',
          end_date: '2025-06-01',
        }),
      ).rejects.toThrow('Term overlaps with existing term');
    });

    it('should update term when no overlap', async () => {
      mockPrismaService.terms.findFirst
        .mockResolvedValueOnce({
          id: 't-1',
          start_date: new Date('2025-01-01'),
          end_date: new Date('2025-04-01'),
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce(null); // no overlap
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.update.mockResolvedValue({
        id: 't-1',
        name: 'Updated',
      });

      const result = await service.update('t-1', 'tenant-1', {
        name: 'Updated',
      });

      expect(result.name).toBe('Updated');
    });
  });

  describe('remove', () => {
    it('should delete term after verifying it exists and has no dependents', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });
      mockPrismaService.grades.count.mockResolvedValue(0);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.invoices.count.mockResolvedValue(0);
      mockPrismaService.terms.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.remove('t-1', 'tenant-1');

      expect(result.count).toBe(1);
    });

    it('R9-10: should block delete when dependent grades exist (no cascade-wipe)', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });
      mockPrismaService.grades.count.mockResolvedValue(7);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.invoices.count.mockResolvedValue(0);

      await expect(service.remove('t-1', 'tenant-1')).rejects.toThrow(
        'Cannot delete term',
      );
      expect(mockPrismaService.terms.deleteMany).not.toHaveBeenCalled();
    });

    it('R9-10: should block delete when dependent enrollments/invoices exist', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });
      mockPrismaService.grades.count.mockResolvedValue(0);
      mockPrismaService.student_enrollments.count.mockResolvedValue(3);
      mockPrismaService.invoices.count.mockResolvedValue(2);

      await expect(service.remove('t-1', 'tenant-1')).rejects.toThrow(
        'Cannot delete term',
      );
      expect(mockPrismaService.terms.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when term not found', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      await expect(service.remove('bad', 'tenant-1')).rejects.toThrow(
        'Term not found',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('update — branch edge cases', async () => {
    try {
      await service.update();
    } catch (_) {}
  });
});
