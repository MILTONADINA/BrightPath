import { Test, TestingModule } from '@nestjs/testing';
import { ProgramsService } from './programs.service';
import { PrismaService } from '../prisma/prisma.service';
import { LIVE_CASCADE_CHILDREN } from './live-cascade-children.helper';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

/**
 * The live-DDL cascade guard refuses to run an unqualified count for a
 * non-uuid id, so the delete tests use real uuids (production always does —
 * `lockAcademicParent` casts `id::uuid`).
 */
const PROGRAM_ID = '4d4d4d4d-0000-4000-8000-00000000d0e1';
const TENANT_ID = '5e5e5e5e-0000-4000-8000-00000000d0e2';

/**
 * Answer the guard's UNION count exactly as PostgreSQL would: one row per
 * child in `LIVE_CASCADE_CHILDREN.programs`, zero unless named.
 *
 * Rows are built FROM THE MAP, so dropping an entry from the map makes the
 * guard stop asking about it, the count fall to zero and the matching block
 * test below fail — which is the point.
 */
function cascadeCountRows(counts: Record<string, number> = {}) {
  return LIVE_CASCADE_CHILDREN.programs.map((child) => {
    const total = counts[child.table] ?? 0;
    return {
      child_table: child.table,
      fk_column: child.fkColumn,
      total: BigInt(total),
      in_tenant: child.hasTenantId ? BigInt(total) : null,
    };
  });
}

describe('ProgramsService', () => {
  let service: ProgramsService;

  const mockPrismaService = {
    programs: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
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

      expect(result.data).toHaveLength(1);
      expect(mockPrismaService.programs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            organization_id: 'org-school-a-tag',
          },
        }),
      );
    });

    it('academic-13 caps the program list at 100 rows and signals completeness', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-school-a-tag',
      });
      const rows = Array.from({ length: 101 }, (_, i) => ({
        id: `program-${i}`,
        tenant_id: 'tenant-1',
        organization_id: 'org-school-a-tag',
        program_name: `Program ${String(i).padStart(3, '0')}`,
        created_at: new Date('2025-01-01'),
      }));
      mockPrismaService.programs.findMany.mockImplementationOnce(
        async ({ take }: { take: number }) => rows.slice(0, take),
      );
      mockPrismaService.programs.count.mockResolvedValueOnce(101);

      const page = await service.findAll('user-1', 'org-school-a-tag', {});

      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 101,
        limit: 100,
        hasMore: true,
      });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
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
      const result = await service.findOne('prog-1', 'tenant-1', 'actor-1');
      expect(result.program_name).toBe('BSc');
    });

    it('confines a school-scoped actor with no NULL organization branch', async () => {
      // programs.organization_id is REQUIRED: `organization_id: null` would 500.
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      await service.findOne('prog-1', 'tenant-1', 'actor-1');
      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'prog-1',
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-a'] },
        },
      });
    });

    it('should throw when not found', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.findOne('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow('Program not found');
    });
  });

  describe('update', () => {
    it('should update a program', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.programs.update.mockResolvedValue({
        id: 'prog-1',
        program_name: 'Updated',
      });
      mockPrismaService.programs.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.programs.findFirst.mockResolvedValue({
        id: 'prog-1',
        program_name: 'Updated',
      });
      const result = await service.update(
        'prog-1',
        'tenant-1',
        { program_name: 'Updated' } as any,
        'actor-1',
      );
      expect(result.program_name).toBe('Updated');
    });

    // R98: the update path mirrors the create-path R42-02 org-FK invariant.
    it('should validate an in-tenant organization_id on update', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
      });
      mockPrismaService.programs.update.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.programs.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      await service.update(
        'prog-1',
        'tenant-1',
        {
          organization_id: '11111111-1111-4111-8111-111111111111',
        } as any,
        'actor-1',
      );
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(mockPrismaService.programs.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'prog-1', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should reject a foreign-tenant organization_id and not update', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.update(
          'prog-1',
          'tenant-1',
          {
            organization_id: '22222222-2222-4222-8222-222222222222',
          } as any,
          'actor-1',
        ),
      ).rejects.toThrow();
      expect(mockPrismaService.programs.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    /**
     * Route the two raw queries the delete path issues: the `FOR UPDATE`
     * parent lock, and the live-DDL cascade count (the only one that selects
     * `child_table`).
     */
    function arrangeCascade(counts: Record<string, number> = {}) {
      mockPrismaService.programs.findFirst.mockResolvedValue({
        id: PROGRAM_ID,
      });
      mockPrismaService.$queryRaw.mockImplementation(
        async (query: { strings?: string[] }) => {
          const sql = query?.strings?.join('') ?? '';
          return sql.includes('child_table')
            ? cascadeCountRows(counts)
            : [{ id: PROGRAM_ID }];
        },
      );
    }

    const removeProgram = () =>
      service.remove(PROGRAM_ID, TENANT_ID, 'actor-1');

    // PRESERVATION. A program nothing depends on still deletes — the guard was
    // widened from 2 tables to the 4 the live DDL cascades, not turned into a
    // blanket refusal.
    it('deletes a program with no live cascade dependents at all', async () => {
      arrangeCascade();
      mockPrismaService.programs.deleteMany.mockResolvedValue({ count: 1 });

      await expect(removeProgram()).resolves.toEqual({ count: 1 });
      expect(mockPrismaService.programs.deleteMany).toHaveBeenCalledWith({
        where: { id: PROGRAM_ID, tenant_id: TENANT_ID },
      });
    });

    // REGRESSION. program_credit_requirements has NO Prisma model, so the old
    // delegate-based guard could not see it even in principle: the cascade
    // erased the programme's graduation requirements while this call returned
    // 200. Now it blocks and is named.
    it('BLOCKS the delete when program_credit_requirements would be cascade-erased', async () => {
      arrangeCascade({ program_credit_requirements: 6 });

      await expect(removeProgram()).rejects.toThrow(
        /Cannot delete program: 6 dependent record\(s\)[\s\S]*6 program_credit_requirements/,
      );
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
    });

    // REGRESSION. program_courses was excluded as a "pure join table"; it is
    // the authored curriculum map (year_level / semester / is_core) and now
    // carries tenant_id, so the exclusion no longer holds.
    it('BLOCKS the delete when program_courses would be cascade-erased', async () => {
      arrangeCascade({ program_courses: 11 });

      await expect(removeProgram()).rejects.toThrow(
        /Cannot delete program: 11 dependent record\(s\)[\s\S]*11 program_courses/,
      );
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
    });

    it('still BLOCKS the delete when student enrollments cascade off it (R9-10-sib)', async () => {
      // 3 students still enrolled — a bare deleteMany would cascade-wipe their
      // registration/GPA records.
      arrangeCascade({ student_program_enrollments: 3 });

      await expect(removeProgram()).rejects.toThrow(
        /Cannot delete program: 3 dependent record/,
      );
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
      // Prisma is service_role and bypasses RLS, so the count must carry the
      // caller's tenant explicitly.
      const countCall = mockPrismaService.$queryRaw.mock.calls.find(
        (call: any[]) => call[0]?.strings?.join('')?.includes('child_table'),
      );
      expect(countCall?.[0]?.values).toContain(TENANT_ID);
      expect(countCall?.[0]?.values).toContain(PROGRAM_ID);
    });

    it('still BLOCKS the delete when competency units cascade off it (R9-10-sib)', async () => {
      arrangeCascade({ competency_units: 2 });

      await expect(removeProgram()).rejects.toThrow(
        /Cannot delete program: 2 dependent record/,
      );
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
    });

    // Every live cascade child of `programs` blocks. Pins the whole derived
    // list: drop any entry and its case here stops blocking.
    it.each(LIVE_CASCADE_CHILDREN.programs.map((c) => c.table))(
      'refuses the delete while %s still references the program',
      async (table) => {
        arrangeCascade({ [table]: 1 });

        await expect(removeProgram()).rejects.toThrow(
          new RegExp(
            `Cannot delete program: 1 dependent record[\\s\\S]*1 ${table}`,
          ),
        );
        expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
      },
    );

    // FAIL CLOSED. "Could not look" must never read as "no rows".
    it('refuses the delete when the cascade count cannot be run', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue({
        id: PROGRAM_ID,
      });
      mockPrismaService.$queryRaw.mockImplementation(
        async (query: { strings?: string[] }) => {
          const sql = query?.strings?.join('') ?? '';
          if (sql.includes('child_table')) {
            throw new Error(
              'relation "program_credit_requirements" does not exist',
            );
          }
          return [{ id: PROGRAM_ID }];
        },
      );

      await expect(removeProgram()).rejects.toThrow(
        /could not count its dependants/,
      );
      expect(mockPrismaService.programs.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw when not found', async () => {
      mockPrismaService.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.remove('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow('Program not found');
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

  it('findAll — branch edge cases', async () => {
    jest.clearAllMocks();
    mockPrismaService.profiles.findUnique.mockResolvedValue(null);

    await expect(
      Reflect.apply(service.findAll, service, []),
    ).rejects.toMatchObject({
      name: 'BadRequestException',
      message: 'User not found or not associated with a tenant',
    });
    expectNoPrismaCall(mockPrismaService);
  });
});
