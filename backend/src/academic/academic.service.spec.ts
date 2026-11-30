import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicYearsService', () => {
  let service: AcademicYearsService;

  const mockPrismaService: any = {
    // remove()/update() now run through runAcademicSerialized, which wraps the
    // whole guard-then-write in a SERIALIZABLE transaction so a dependent row
    // cannot be inserted between the dependency count and the delete. Every
    // test therefore needs $transaction to actually run its callback.
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) =>
      cb(mockPrismaService),
    ),
    // lockAcademicParent takes a `SELECT ... FOR UPDATE` on the tenant-owned
    // parent before checking dependents, so a dependent insert cannot land
    // between the guard and the delete. Default: the parent row exists.
    $queryRaw: jest.fn().mockResolvedValue([{ id: '1' }]),
    academic_years: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn().mockResolvedValue(1),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    terms: {
      count: jest.fn(),
      // The date-range guard rejects narrowing a year so that an existing term
      // would fall outside it; default null = no such term.
      findFirst: jest.fn().mockResolvedValue(null),
    },
    student_enrollments: {
      count: jest.fn(),
    },
    invoices: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicYearsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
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
    it('should return all academic years for user tenant', async () => {
      const mockUser = { tenant_id: 'tenant-1' };
      const mockYears = [
        {
          id: '1',
          name: '2024-2025',
          is_current: false,
          tenant_id: 'tenant-1',
        },
      ];
      mockPrismaService.profiles.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.academic_years.findMany.mockResolvedValue(mockYears);

      const result = await service.findAll('user-1');

      expect(result.data).toHaveLength(1);
      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(mockPrismaService.academic_years.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
        take: 101,
      });
    });
  });

  describe('findOne', () => {
    it('should return a single academic year', async () => {
      const mockYear = {
        id: '1',
        name: '2025-2026',
        is_current: true,
        tenant_id: 'tenant-1',
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue(mockYear);

      const result = await service.findOne('1', 'tenant-1');

      expect(result).toEqual(mockYear);
      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: '1', tenant_id: 'tenant-1' },
      });
    });
  });

  describe('create', () => {
    it('should create an academic year', async () => {
      const createData = {
        name: '2026-2027',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        tenant_id: 'tenant-1',
      };
      const mockCreated = { id: '3', ...createData };
      mockPrismaService.academic_years.create.mockResolvedValue(mockCreated);

      const result = await service.create(createData);

      expect(result.name).toBe('2026-2027');
      expect(mockPrismaService.academic_years.create).toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update an academic year', async () => {
      const updateData = { is_current: true };
      const mockUpdated = { id: '1', name: '2025-2026', is_current: true };
      // R92: update() first re-reads the existing row via findOne (findFirst)
      // to merge dates and re-run the start<=end invariant before writing.
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: '1',
        name: '2025-2026',
        is_current: false,
        tenant_id: 'tenant-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      // is_current:true takes the atomic $transaction branch.
      mockPrismaService.$transaction.mockImplementation(
        async (cb: (tx: typeof mockPrismaService) => unknown) =>
          cb(mockPrismaService),
      );
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.academic_years.update.mockResolvedValue(mockUpdated);

      const result = await service.update('1', 'tenant-1', updateData);

      expect(result.is_current).toBe(true);
    });
  });

  describe('remove', () => {
    // remove() ARCHIVES rather than deletes. An academic year anchors terms and
    // grades, course offerings and LMS submissions, fees, timetables and
    // enrolments, so a hard delete cannot be made safe by counting children —
    // the counts can never be exhaustive, and a miss destroys history.
    it('archives the tenant-scoped year instead of deleting it', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: '1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.remove('1', 'tenant-1');

      expect(result.count).toBe(1);
      expect(mockPrismaService.academic_years.updateMany).toHaveBeenCalledWith({
        where: { id: '1', tenant_id: 'tenant-1' },
        data: {
          status: 'archived',
          is_current: false,
          updated_at: expect.any(Date),
        },
      });
      // The whole point: history survives.
      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.academic_years.delete).not.toHaveBeenCalled();
    });

    it('still archives — and still never deletes — when dependents exist', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: '1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.terms.count.mockResolvedValue(2);
      mockPrismaService.student_enrollments.count.mockResolvedValue(5);
      mockPrismaService.invoices.count.mockResolvedValue(3);
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(service.remove('1', 'tenant-1')).resolves.toEqual({
        count: 1,
      });

      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('archives only within the caller tenant', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(service.remove('1', 'other-tenant')).rejects.toThrow();
      expect(
        mockPrismaService.academic_years.updateMany,
      ).not.toHaveBeenCalled();
    });
  });
});
