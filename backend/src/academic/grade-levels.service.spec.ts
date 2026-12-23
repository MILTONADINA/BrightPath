import { Test, TestingModule } from '@nestjs/testing';
import { GradeLevelsService } from './grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';
import { LIVE_CASCADE_CHILDREN } from './live-cascade-children.helper';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

/**
 * `remove` guards the delete on the LIVE `ON DELETE CASCADE` children of
 * `grade_levels` (exam_timetable_entries, fee_structures, form_streams), which
 * it counts with raw SQL rather than Prisma delegates — `form_streams` has no
 * Prisma model. The ids must therefore be real uuids: the guard refuses to run
 * an unqualified count on anything else.
 */
const GRADE_LEVEL_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_ID = '22222222-2222-4222-8222-222222222222';

/** Rows the live cascade would erase, per child table, for the next remove(). */
let cascadeCounts: Record<string, number> = {};

describe('GradeLevelsService', () => {
  let service: GradeLevelsService;

  const mockPrismaService: any = {
    grade_levels: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    // RESTRICT children: PostgreSQL refuses these itself, so the guard must
    // never consult them. Non-zero so a regression would be visible.
    student_enrollments: { count: jest.fn().mockResolvedValue(5) },
    classes: { count: jest.fn().mockResolvedValue(4) },
    fee_structures: { count: jest.fn().mockResolvedValue(0) },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    profiles: {
      findUnique: jest.fn(),
    },
    organizations: { findFirst: jest.fn() },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    $queryRaw: jest.fn((query: any) => {
      const text: string = (query?.strings ?? []).join(' ');
      if (text.includes('FOR UPDATE')) {
        return Promise.resolve([{ id: GRADE_LEVEL_ID }]);
      }
      return Promise.resolve(
        LIVE_CASCADE_CHILDREN.grade_levels.map((child) => {
          const rows = BigInt(cascadeCounts[child.table] ?? 0);
          return {
            child_table: child.table,
            fk_column: child.fkColumn,
            total: rows,
            in_tenant: child.hasTenantId ? rows : null,
          };
        }),
      );
    }),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((cb: any) => cb(mockPrismaService)),
  };

  beforeEach(async () => {
    cascadeCounts = {};
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradeLevelsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<GradeLevelsService>(GradeLevelsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('create — branch edge cases', async () => {
    mockPrismaService.profiles.findUnique.mockResolvedValue(null);

    await expect(
      Reflect.apply(service.create, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'User not found or not associated with a tenant',
    });
    expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.grade_levels.create).not.toHaveBeenCalled();
    expectNoPrismaCall(mockPrismaService);
  });

  it('findAll — branch edge cases', async () => {
    mockPrismaService.profiles.findUnique.mockResolvedValue(null);

    await expect(
      Reflect.apply(service.findAll, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'User not found or not associated with a tenant',
    });
    expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.grade_levels.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.grade_levels.count).not.toHaveBeenCalled();
    expectNoPrismaCall(mockPrismaService);
  });

  describe('findAll', () => {
    it('should return grade levels scoped by tenant_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.grade_levels.findMany.mockResolvedValue([
        { id: '1', name: 'Grade 1', tenant_id: 'tenant-1' },
      ]);
      mockPrismaService.grade_levels.count.mockResolvedValue(1);

      const result = await service.findAll('user-1');

      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(result.data).toHaveLength(1);
    });

    it('restricts school-scoped actors to their own grade levels', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      mockPrismaService.grade_levels.findMany.mockResolvedValue([]);

      await service.findAll('admin-a');

      expect(mockPrismaService.grade_levels.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            AND: [
              {
                OR: [
                  { organization_id: { in: ['school-a'] } },
                  { organization_id: null },
                ],
              },
            ],
          },
        }),
      );
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });

  describe('create', () => {
    it('should create grade level scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.grade_levels.create.mockResolvedValue({
        id: 'gl1',
        name: 'Grade 1',
      });

      const result = await service.create('user-1', {
        name: 'Grade 1',
        level: 1,
      } as any);

      expect(result.id).toBe('gl1');
      expect(mockPrismaService.grade_levels.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });
      await expect(service.create('user-1', {} as any)).rejects.toThrow();
    });

    // R53-01: a client organization_id pointing at another tenant's org must be
    // rejected BEFORE the write (Prisma bypasses RLS).
    it('rejects a cross-tenant organization_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          name: 'Grade 1',
          level: 1,
          organization_id: 'foreign-org',
        } as any),
      ).rejects.toThrow(/not found/i);
      expect(mockPrismaService.grade_levels.create).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return grade level by id', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: 'gl1',
        name: 'Grade 2',
      });
      const result = await service.findOne('gl1', 'tenant-1', 'actor-1');
      expect(result.name).toBe('Grade 2');
    });

    it('should throw when not found', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      await expect(
        service.findOne('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow('Grade level not found');
    });
  });

  describe('update', () => {
    it('should update grade level', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: 'gl1',
        name: 'Updated',
      });
      mockPrismaService.grade_levels.update.mockResolvedValue({
        id: 'gl1',
        name: 'Updated',
      });
      const result = await service.update(
        'gl1',
        'tenant-1',
        { name: 'Updated' } as any,
        'actor-1',
      );
      expect(result.name).toBe('Updated');
      expect(mockPrismaService.grade_levels.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'gl1', tenant_id: 'tenant-1' }),
          data: { name: 'Updated' },
        }),
      );
    });

    it('should throw when not found', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      await expect(
        service.update('bad', 'tenant-1', {} as any, 'actor-1'),
      ).rejects.toThrow('Grade level not found');
    });

    it('rejects and audits school reparenting while a live fee depends on the grade', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
        organization_id: 'school-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-2',
      });
      mockPrismaService.fee_structures.count.mockResolvedValue(2);

      await expect(
        service.update(
          GRADE_LEVEL_ID,
          TENANT_ID,
          { organization_id: 'school-2' } as any,
          'actor-1',
        ),
      ).rejects.toThrow(/referenced by fee structures/);
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT_ID,
          user_id: 'actor-1',
          action: 'grade_level.reparent_denied',
          status: 'denied',
          changes: expect.objectContaining({ fee_structure_dependants: 2 }),
        }),
      });
      expect(mockPrismaService.grade_levels.update).not.toHaveBeenCalled();
    });

    it('does not let Prisma set-operation syntax bypass the fee-dependant guard', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
        organization_id: 'school-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-2',
      });
      mockPrismaService.fee_structures.count.mockResolvedValue(1);

      await expect(
        service.update(
          GRADE_LEVEL_ID,
          TENANT_ID,
          { organization_id: { set: 'school-2' } } as any,
          'actor-1',
        ),
      ).rejects.toThrow(/referenced by fee structures/);
      expect(mockPrismaService.grade_levels.update).not.toHaveBeenCalled();
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalled();
    });

    it('re-authorizes the current school after the catalog lock instead of trusting a stale same-school read', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-1' },
      ]);
      // Deterministic interleaving: by the time this request owns the catalog
      // lock, another authorized writer has moved the grade to school-2.
      // The new scoped query returns no row for the moved school.
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-1',
      });

      await expect(
        service.update(
          GRADE_LEVEL_ID,
          TENANT_ID,
          { organization_id: 'school-1' },
          'actor-1',
        ),
      ).rejects.toThrow('Grade level not found');
      expect(mockPrismaService.fee_structures.count).not.toHaveBeenCalled();
      expect(mockPrismaService.grade_levels.updateMany).not.toHaveBeenCalled();
    });

    it('conditions a name-only write on the grade current authorized school', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-1' },
      ]);
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
        name: 'Updated',
        organization_id: 'school-1',
      });

      await service.update(
        GRADE_LEVEL_ID,
        TENANT_ID,
        { name: 'Updated' } as any,
        'actor-1',
      );

      expect(mockPrismaService.grade_levels.updateMany).toHaveBeenCalledWith({
        where: {
          id: GRADE_LEVEL_ID,
          tenant_id: TENANT_ID,
          organization_id: { in: ['school-1'] },
        },
        data: { name: 'Updated' },
      });
    });
  });

  describe('remove', () => {
    it('should delete grade level when it has no dependents', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
      });
      mockPrismaService.grade_levels.deleteMany.mockResolvedValue({ count: 1 });
      const result = await service.remove(GRADE_LEVEL_ID, TENANT_ID, 'actor-1');
      expect(result).toEqual({ count: 1 });
    });

    it.each(['exam_timetable_entries', 'fee_structures', 'form_streams'])(
      'blocks the delete when live cascade child %s would be erased',
      async (table) => {
        mockPrismaService.grade_levels.findFirst.mockResolvedValue({
          id: GRADE_LEVEL_ID,
        });
        cascadeCounts = { [table]: 3 };
        await expect(
          service.remove(GRADE_LEVEL_ID, TENANT_ID, 'actor-1'),
        ).rejects.toThrow(`Cannot delete grade level: 3 dependent record(s)`);
        await expect(
          service.remove(GRADE_LEVEL_ID, TENANT_ID, 'actor-1'),
        ).rejects.toThrow(`3 ${table}`);
        expect(
          mockPrismaService.grade_levels.deleteMany,
        ).not.toHaveBeenCalled();
      },
    );

    it('no longer blocks on the RESTRICT children PostgreSQL already refuses', async () => {
      // The old guard counted student_enrollments and classes — both RESTRICT —
      // and so refused deletes that were safe while missing every real cascade.
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
      });
      mockPrismaService.grade_levels.deleteMany.mockResolvedValue({ count: 1 });
      await expect(
        service.remove(GRADE_LEVEL_ID, TENANT_ID, 'actor-1'),
      ).resolves.toEqual({ count: 1 });
      expect(
        mockPrismaService.student_enrollments.count,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.classes.count).not.toHaveBeenCalled();
    });

    it('should throw when not found', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      await expect(
        service.remove('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow('Grade level not found');
    });
  });
});
