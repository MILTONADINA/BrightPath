import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicYearsService', () => {
  let service: AcademicYearsService;

  const mockPrismaService: any = {
    academic_years: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    terms: { count: jest.fn(), findFirst: jest.fn().mockResolvedValue(null) },
    student_enrollments: { count: jest.fn() },
    invoices: { count: jest.fn() },
    profiles: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-parent' }]),
    // Run the transaction callback against the same mock prisma client.
    $transaction: jest.fn((fn: any) => fn(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicYearsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AcademicYearsService>(AcademicYearsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return academic years scoped by tenant_id', async () => {
      const tenantId = 'tenant-1';
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: tenantId,
      });
      mockPrismaService.academic_years.findMany.mockResolvedValue([
        { id: '1', name: '2025-2026', tenant_id: tenantId },
      ]);

      const result = await service.findAll('user-1');

      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(mockPrismaService.academic_years.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: tenantId } }),
      );
      expect(result.data).toHaveLength(1);
    });

    it('academic-12 caps the list at 100 rows and signals completeness', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const rows = Array.from({ length: 101 }, (_, i) => ({
        id: `ay-${i}`,
        tenant_id: 'tenant-1',
        created_at: new Date('2025-01-01'),
        start_date: new Date('2025-01-01'),
      }));
      mockPrismaService.academic_years.findMany.mockImplementation(
        async ({ take }: { take: number }) => rows.slice(0, take),
      );
      mockPrismaService.academic_years.count.mockResolvedValue(101);

      const page = await service.findAll('user-1');

      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 101,
        limit: 100,
        hasMore: true,
      });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });

  // R17-04: exactly one academic year per tenant may be is_current=true.
  describe('create — single-current invariant', () => {
    it('plain create (is_current omitted) does not run the unset transaction', async () => {
      mockPrismaService.academic_years.create.mockResolvedValue({ id: 'ay-1' });

      await service.create({
        tenant_id: 'tenant-1',
        name: '2025-2026',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      } as any);

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(
        mockPrismaService.academic_years.updateMany,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.academic_years.create).toHaveBeenCalled();
    });

    it('create with is_current:true unsets every other current year in the tenant first', async () => {
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.academic_years.create.mockResolvedValue({ id: 'ay-2' });

      await service.create({
        tenant_id: 'tenant-1',
        name: '2026-2027',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        is_current: true,
      } as any);

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.academic_years.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', is_current: true },
        data: { is_current: false },
      });
      expect(mockPrismaService.academic_years.create).toHaveBeenCalled();
    });
  });

  describe('R92 — date invariant', () => {
    it('create rejects an inverted window (end_date < start_date)', () => {
      // create() validates synchronously before returning a promise.
      expect(() =>
        service.create({
          tenant_id: 'tenant-1',
          name: 'bad',
          start_date: new Date('2026-09-01'),
          end_date: new Date('2026-01-01'),
        } as any),
      ).toThrow('end date must not be before start date');
      expect(mockPrismaService.academic_years.create).not.toHaveBeenCalled();
    });

    it('update rejects when the MERGED window inverts (patch end before existing start)', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-target',
        start_date: new Date('2026-09-01'),
        end_date: new Date('2027-06-30'),
      });
      await expect(
        service.update('ay-target', 'tenant-1', {
          end_date: new Date('2026-01-01'),
        } as any),
      ).rejects.toThrow('end date must not be before start date');
      expect(mockPrismaService.academic_years.update).not.toHaveBeenCalled();
    });

    it('rejects a zero-length academic year', () => {
      expect(() =>
        service.create({
          tenant_id: 'tenant-1',
          name: 'zero-window-W012',
          start_date: new Date('2026-09-01'),
          end_date: new Date('2026-09-01'),
        } as any),
      ).toThrow('start date must be before end date');
    });

    it('rejects a shortened window that excludes a non-empty child term', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-target',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValueOnce({
        id: 'term-outside-W012',
        name: 'TERM-OUTSIDE-W012',
      });

      await expect(
        service.update('ay-target', 'tenant-1', {
          end_date: new Date('2026-06-30'),
        } as any),
      ).rejects.toThrow('TERM-OUTSIDE-W012');
      expect(mockPrismaService.academic_years.update).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: 'Serializable' },
      );
      const childWhere =
        mockPrismaService.terms.findFirst.mock.calls.at(-1)[0].where;
      expect(childWhere).toMatchObject({
        tenant_id: 'tenant-1',
        academic_year_id: 'ay-target',
      });
      expect(childWhere.OR).toHaveLength(2);
    });

    it('allows a forward expansion when no term is excluded', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-expand-W012',
        start_date: new Date('2026-02-01'),
        end_date: new Date('2026-11-30'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.academic_years.update.mockResolvedValue({
        id: 'ay-expand-W012',
        name: 'YEAR-EXPANDED-W012',
      });

      await expect(
        service.update('ay-expand-W012', 'tenant-1', {
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
        } as any),
      ).resolves.toMatchObject({ name: 'YEAR-EXPANDED-W012' });
      expect(mockPrismaService.academic_years.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('update — single-current invariant', () => {
    it('update with is_current:true unsets the OTHER current years in the tenant atomically', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-target',
      });
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.academic_years.update.mockResolvedValue({
        id: 'ay-target',
      });

      await service.update('ay-target', 'tenant-1', { is_current: true });

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.academic_years.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          is_current: true,
          id: { not: 'ay-target' },
        },
        data: { is_current: false },
      });
      expect(mockPrismaService.academic_years.update).toHaveBeenCalledWith({
        where: { id: 'ay-target', tenant_id: 'tenant-1' },
        data: { is_current: true },
      });
    });

    it('update that does not set is_current:true skips the unset transaction', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-target',
      });
      mockPrismaService.academic_years.update.mockResolvedValue({
        id: 'ay-target',
      });

      await service.update('ay-target', 'tenant-1', { name: 'Renamed' });

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(
        mockPrismaService.academic_years.updateMany,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.academic_years.update).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should throw when year not found', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);
      await expect(service.remove('bad-id', 't1')).rejects.toThrow();
    });

    it('archives a truly empty year without physically deleting it', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
      });
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.remove('ay-1', 'tenant-1');
      expect(result.count).toBe(1);
      expect(mockPrismaService.academic_years.updateMany).toHaveBeenCalledWith({
        where: { id: 'ay-1', tenant_id: 'tenant-1' },
        data: expect.objectContaining({
          status: 'archived',
          is_current: false,
          updated_at: expect.any(Date),
        }),
      });
      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('preserves an LMS coursework chain by archiving its academic year', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        course_offerings: [
          {
            id: 'offering-W007',
            assignments: [
              {
                id: 'assignment-W007',
                submissions: [{ id: 'submission-W007' }],
              },
            ],
          },
        ],
      });
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(service.remove('ay-1', 'tenant-1')).resolves.toEqual({
        count: 1,
      });
      expect(mockPrismaService.academic_years.updateMany).toHaveBeenCalled();
      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });
});
