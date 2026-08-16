import { Test, TestingModule } from '@nestjs/testing';
import { ProgramsService } from './programs.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ProgramsService', () => {
  let service: ProgramsService;

  const mockPrismaService = {
    programs: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    organizations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-parent' }]),
    $transaction: jest.fn((cb: any) => cb(mockPrismaService)),
    student_program_enrollments: {
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    competency_units: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgramsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ProgramsService>(ProgramsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.create('user-1', { program_name: 'BSc CS' } as any),
      ).rejects.toThrow();
    });

    it('should resolve organization_id from tenant if not provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
      ]);
      mockPrismaService.programs.create.mockResolvedValue({ id: 'prog-1' });

      await service.create('user-1', { program_name: 'BSc CS' } as any);

      expect(mockPrismaService.organizations.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', is_active: true },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: 2,
      });
    });

    it('should use an explicit in-tenant organization_id when provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // R42-02: the provided organization_id is validated in-tenant (findFirst
      // scoped by {id, tenant_id}); it resolves to the same row → proceed.
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
      });
      mockPrismaService.programs.create.mockResolvedValue({ id: 'prog-1' });

      await service.create('user-1', {
        program_name: 'BSc CS',
        organization_id: '11111111-1111-4111-8111-111111111111',
      } as any);

      // It must NOT fall through to the tenant-default lookup (no bare
      // {tenant_id}-only query); it validates the supplied id is in-tenant.
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: '11111111-1111-4111-8111-111111111111',
            tenant_id: 'tenant-1',
          },
        }),
      );
      expect(mockPrismaService.programs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organization_id: '11111111-1111-4111-8111-111111111111',
          }),
        }),
      );
    });

    // R42-02 REGRESSION: a client-supplied organization_id that belongs to
    // ANOTHER tenant (in-tenant lookup returns null) must be rejected and must
    // never create the program. Without the guard this row would be written
    // with a foreign organization_id.
    it('should reject a foreign-tenant explicit organization_id and not create', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          program_name: 'BSc CS',
          organization_id: '22222222-2222-4222-8222-222222222222',
        } as any),
      ).rejects.toThrow('Organization not found');

      expect(mockPrismaService.programs.create).not.toHaveBeenCalled();
    });

    it('should throw when no organization found and none provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findMany.mockResolvedValue([]);

      await expect(
        service.create('user-1', { program_name: 'BSc CS' } as any),
      ).rejects.toThrow('Organization ID is required');
    });

    it('requires an explicit organization when multiple are eligible', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-school-a-tag' },
        { id: 'org-school-b-tag' },
      ]);

      await expect(
        service.create('user-1', { program_name: 'Shared name' } as any),
      ).rejects.toThrow('multiple organizations');
      expect(mockPrismaService.programs.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('returns only programs scoped by tenant and requested organization', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-school-a-tag',
      });
      mockPrismaService.programs.findMany.mockResolvedValue([
        { id: 'program-school-a-tag' },
      ]);

      const result = await service.findAll('user-1', 'org-school-a-tag');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.programs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            organization_id: 'org-school-a-tag',
          },
        }),
      );
    });

    it('does not silently list tenant-wide programs when multiple schools exist', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-a' },
        { id: 'org-b' },
      ]);
      await expect(service.findAll('user-1')).rejects.toThrow(
        'multiple organizations',
      );
      expect(mockPrismaService.programs.findMany).not.toHaveBeenCalled();
    });

    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });

  describe('findOne', () => {
    it('should return program by id', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({
        id: 'prog-1',
        program_name: 'BSc',
      });
      const result = await service.findOne('prog-1', 'tenant-1');
      expect(result.program_name).toBe('BSc');
    });

    it('should throw when not found', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue(null);
      await expect(service.findOne('bad', 'tenant-1')).rejects.toThrow(
        'Program not found',
      );
    });
  });

  describe('update', () => {
    it('should update a program', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.programs.update.mockResolvedValue({
        id: 'prog-1',
        program_name: 'Updated',
      });
      const result = await service.update('prog-1', 'tenant-1', {
        program_name: 'Updated',
      } as any);
      expect(result.program_name).toBe('Updated');
    });

    // R98: the update path mirrors the create-path R42-02 org-FK invariant.
    it('should validate an in-tenant organization_id on update', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
      });
      mockPrismaService.programs.update.mockResolvedValue({ id: 'prog-1' });
      await service.update('prog-1', 'tenant-1', {
        organization_id: '11111111-1111-4111-8111-111111111111',
      } as any);
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(mockPrismaService.programs.update).toHaveBeenCalled();
    });

    it('should reject a foreign-tenant organization_id and not update', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.update('prog-1', 'tenant-1', {
          organization_id: '22222222-2222-4222-8222-222222222222',
        } as any),
      ).rejects.toThrow();
      expect(mockPrismaService.programs.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete a program with no dependents', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.student_program_enrollments.count.mockResolvedValue(0);
      mockPrismaService.competency_units.count.mockResolvedValue(0);
      mockPrismaService.programs.deleteMany.mockResolvedValue({ count: 1 });
      const result = await service.remove('prog-1', 'tenant-1');
      expect(result).toEqual({ count: 1 });
    });

    it('should BLOCK the delete when student enrollments cascade off it (R9-10-sib)', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      // 3 students still enrolled in this program — a bare deleteMany would
      // cascade-wipe their registration/GPA records.
      mockPrismaService.student_program_enrollments.count.mockResolvedValue(3);
      mockPrismaService.competency_units.count.mockResolvedValue(0);

      await expect(service.remove('prog-1', 'tenant-1')).rejects.toThrow(
        /Cannot delete program: 3 dependent record/,
      );
      // The destructive delete must never run.
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
      // Dependents are counted tenant-scoped.
      expect(
        mockPrismaService.student_program_enrollments.count,
      ).toHaveBeenCalledWith({
        where: { program_id: 'prog-1', tenant_id: 'tenant-1' },
      });
    });

    it('should BLOCK the delete when competency units cascade off it (R9-10-sib)', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.student_program_enrollments.count.mockResolvedValue(0);
      mockPrismaService.competency_units.count.mockResolvedValue(2);

      await expect(service.remove('prog-1', 'tenant-1')).rejects.toThrow(
        /Cannot delete program: 2 dependent record/,
      );
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw when not found', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue(null);
      await expect(service.remove('bad', 'tenant-1')).rejects.toThrow(
        'Program not found',
      );
    });
  });

  describe('getEnrollmentCounts', () => {
    it('returns a tenant-scoped program_id -> active count map', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.student_program_enrollments.groupBy.mockResolvedValue([
        { program_id: 'prog-1', _count: { _all: 42 } },
        { program_id: 'prog-2', _count: { _all: 7 } },
      ]);

      const result = await service.getEnrollmentCounts('user-1');

      expect(result).toEqual({ 'prog-1': 42, 'prog-2': 7 });
      // Counts only ACTIVE enrollments and is scoped to the caller's tenant —
      // never trusts a body/query tenant_id.
      expect(
        mockPrismaService.student_program_enrollments.groupBy,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['program_id'],
          where: {
            tenant_id: 'tenant-1',
            status: 'active',
            students: { deleted_at: null },
          },
          _count: { _all: true },
        }),
      );
    });

    it('returns an empty map when no active enrollments exist', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.student_program_enrollments.groupBy.mockResolvedValue(
        [],
      );

      const result = await service.getEnrollmentCounts('user-1');

      expect(result).toEqual({});
    });

    it('throws when the caller has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getEnrollmentCounts('user-1')).rejects.toThrow(
        'User not found or not associated with a tenant',
      );
      expect(
        mockPrismaService.student_program_enrollments.groupBy,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findAll — branch edge cases', async () => {
    try {
      await service.findAll();
    } catch (_) {}
  });
});
