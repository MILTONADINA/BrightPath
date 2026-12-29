import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

/**
 * Both the `FOR UPDATE` parent lock and the live-DDL cascade count go through
 * `$queryRaw`, so the mock has to tell them apart. Only the cascade count
 * projects `child_table`; the lock is the one that must answer with the parent
 * row. The count answers ONE row per `FROM public.<table> WHERE <fk> =` the
 * guard actually asked for, which is how these tests can assert that a table
 * with no Prisma model (course_prerequisites, discussion_forums) is queried at
 * all.
 */
let cascadeCounts: Record<string, number> = {};
const setCascadeCounts = (counts: Record<string, number>) => {
  cascadeCounts = counts;
};

const CHILD_QUERY = /FROM\s+public\.(\w+)\s+WHERE\s+(\w+)\s*=/g;

function cascadeCountRows(sql: string) {
  const rows: Array<{
    child_table: string;
    fk_column: string;
    total: bigint;
    in_tenant: bigint;
  }> = [];
  CHILD_QUERY.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CHILD_QUERY.exec(sql)) !== null) {
    const [, table, fkColumn] = match;
    const total = BigInt(cascadeCounts[`${table}.${fkColumn}`] ?? 0);
    rows.push({
      child_table: table,
      fk_column: fkColumn,
      total,
      in_tenant: total,
    });
  }
  return rows;
}

describe('CoursesService', () => {
  let service: CoursesService;

  const mockPrismaService: any = {
    courses: {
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
    user_roles: {
      findMany: jest.fn(),
    },
    programs: {
      findFirst: jest.fn(),
    },
    program_courses: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
    student_course_enrollments: {
      count: jest.fn(),
    },
    course_offerings: {
      count: jest.fn(),
    },
    lms_assignments: {
      count: jest.fn(),
    },
    // Run the callback against the prisma mock itself so tx.* resolves to the
    // same jest mocks; surface a thrown create so the link replacement is atomic.
    $transaction: jest.fn((cb: any) => cb(mockPrismaService)),
    $queryRaw: jest.fn(async (query: { strings?: string[] }) => {
      const sql = query?.strings?.join('') ?? '';
      if (!sql.includes('child_table')) return [{ id: 'locked-parent' }];
      return cascadeCountRows(sql);
    }),
  };

  /** The joined SQL text of the cascade count the guard just ran. */
  const cascadeCall = () =>
    mockPrismaService.$queryRaw.mock.calls.find((call: any[]) =>
      (call[0]?.strings?.join('') ?? '').includes('child_table'),
    );
  const cascadeSql = () => cascadeCall()?.[0]?.strings?.join('') ?? '';
  const cascadeValues = () => cascadeCall()?.[0]?.values ?? [];

  beforeEach(async () => {
    setCascadeCounts({});
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('findAll — branch edge cases', async () => {
    mockPrismaService.profiles.findUnique.mockResolvedValue(null);

    await expect(
      Reflect.apply(service.findAll, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'User not found or not associated with a tenant',
    });
    // Prisma rejects `findUnique({ where: { id: undefined } })` itself, so the
    // unit must refuse before the lookup, not rely on an empty result.
    expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.courses.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.courses.count).not.toHaveBeenCalled();
    expectNoPrismaCall(mockPrismaService);
  });

  describe('create', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          course_code: 'CS101',
          course_name: 'Intro',
        } as any),
      ).rejects.toThrow();
    });

    it('should create course without program_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.create.mockResolvedValue({
        id: 'c-1',
        course_code: 'CS101',
      });

      const result = await service.create('user-1', {
        course_code: 'CS101',
        course_name: 'Intro',
      } as any);

      expect(result.id).toBe('c-1');
      expect(mockPrismaService.courses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            course_code: 'CS101',
            tenants: { connect: { id: 'tenant-1' } },
          }),
        }),
      );
    });

    it('should persist theory/practical hours and elective/active flags on create', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.create.mockResolvedValue({ id: 'c-1' });

      await service.create('user-1', {
        course_code: 'TV201',
        course_name: 'Welding',
        credit_hours: 4,
        level: 2,
        description: 'Practical welding',
        theory_hours: 10,
        practical_hours: 30,
        is_elective: true,
        is_active: false,
      } as any);

      expect(mockPrismaService.courses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            theory_hours: 10,
            practical_hours: 30,
            is_elective: true,
            is_active: false,
          }),
        }),
      );
    });

    it('should create course with program_id link', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.courses.create.mockResolvedValue({ id: 'c-1' });

      await service.create('user-1', {
        course_code: 'CS101',
        course_name: 'Intro',
        program_id: 'prog-1',
      } as any);

      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: { id: 'prog-1', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true },
      });
      expect(mockPrismaService.courses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            program_courses: expect.objectContaining({
              create: expect.objectContaining({
                program_id: 'prog-1',
                // program_courses.tenant_id exists in the live database but was
                // missing from the Prisma model, so every link this service
                // created landed unstamped and unattributable to a tenant.
                tenant_id: 'tenant-1',
              }),
            }),
          }),
        }),
      );
    });

    it('should reject a program_id from another tenant (IDOR)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // Program belongs to another tenant → scoped lookup returns null
      mockPrismaService.programs.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          course_code: 'CS101',
          course_name: 'Intro',
          program_id: 'prog-other-tenant',
        } as any),
      ).rejects.toThrow('Program not found');

      expect(mockPrismaService.courses.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('INV-TRUTH-004: a call without page/limit returns the paged envelope, never a 100-row bare array', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const rows = Array.from({ length: 150 }, (_, i) => ({
        id: `c-${i}`,
        course_code: `C${i}`,
        program_courses: [],
      }));
      mockPrismaService.courses.findMany.mockImplementationOnce(
        async (args: { skip: number; take: number }) =>
          rows.slice(args.skip, args.skip + args.take),
      );
      mockPrismaService.courses.count.mockResolvedValueOnce(150);

      const result = await service.findAll('user-1');

      expect(Array.isArray(result)).toBe(false);
      expect(result.data).toHaveLength(100);
      expect(result.meta).toMatchObject({ total: 150, hasMore: true });
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow();
    });

    it('should return flattened courses with programs', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([
        {
          id: 'c-1',
          course_code: 'CS101',
          program_courses: [{ programs: { id: 'prog-1', program_name: 'CS' } }],
        },
      ]);

      const result = await service.findAll('user-1');

      expect(result.data[0].programs).toEqual({ id: 'prog-1', name: 'CS' });
    });

    it('should return null programs when course has no program_courses', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([
        { id: 'c-1', course_code: 'CS101', program_courses: [] },
      ]);

      const result = await service.findAll('user-1');

      expect(result.data[0].programs).toBeNull();
    });

    it('should filter by programId when provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.programs.findFirst.mockResolvedValue({
        id: 'prog-1',
        organization_id: 'org-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 'prog-1');

      expect(mockPrismaService.courses.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            program_courses: {
              some: { program_id: 'prog-1', tenant_id: 'tenant-1' },
            },
          }),
        }),
      );
    });

    it('returns an authoritative bounded page and applies search before pagination', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([
        { id: 'c-26', course_code: 'MATH-26', program_courses: [] },
      ]);
      mockPrismaService.courses.count.mockResolvedValue(26);

      const result = await service.findAll('user-1', {
        search: '  math  ',
        page: 2,
        limit: 25,
      });

      expect(mockPrismaService.courses.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            OR: [
              { course_code: { contains: 'math', mode: 'insensitive' } },
              { course_name: { contains: 'math', mode: 'insensitive' } },
            ],
          }),
          skip: 25,
          take: 25,
        }),
      );
      expect(result).toMatchObject({
        data: [expect.objectContaining({ id: 'c-26' })],
        meta: { total: 26, page: 2, limit: 25, hasMore: false },
      });
    });
  });

  describe('findOne', () => {
    it('should return course with program_courses', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({
        id: 'c-1',
        course_code: 'CS101',
      });

      const result = await service.findOne('c-1', 'tenant-1', 'user-1');

      expect(result.id).toBe('c-1');
    });

    it('should throw NotFoundException when course not found', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('bad-id', 'tenant-1', 'user-1'),
      ).rejects.toThrow('Course not found');
    });
  });

  describe('update', () => {
    it('should update course with new program_id', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-2' });
      mockPrismaService.program_courses.createMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.courses.update.mockResolvedValue({
        id: 'c-1',
        course_name: 'Updated',
      });
      mockPrismaService.courses.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.courses.findFirst.mockResolvedValue({
        id: 'c-1',
        course_name: 'Updated',
      });

      const result = await service.update(
        'c-1',
        'tenant-1',
        {
          course_name: 'Updated',
          program_id: 'prog-2',
        } as any,
        'user-1',
      );

      expect(result.course_name).toBe('Updated');
      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: { id: 'prog-2', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true },
      });
      // The writes run inside one transaction.
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      // INV-CONC-004: the request names ONE programme, so the course's links to
      // every other programme — and the authored year_level/semester/is_core of
      // an existing link — must survive the edit. A deleteMany keyed on
      // course_id alone erased the whole curriculum map.
      expect(
        mockPrismaService.program_courses.deleteMany,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.program_courses.createMany).toHaveBeenCalledWith(
        {
          data: [
            expect.objectContaining({
              course_id: 'c-1',
              program_id: 'prog-2',
              tenant_id: 'tenant-1',
            }),
          ],
          skipDuplicates: true,
        },
      );
    });

    it('should reject a program_id from another tenant (IDOR)', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.programs.findFirst.mockResolvedValue(null);

      await expect(
        service.update(
          'c-1',
          'tenant-1',
          {
            course_name: 'Updated',
            program_id: 'prog-other-tenant',
          } as any,
          'user-1',
        ),
      ).rejects.toThrow('Program not found');

      // No link mutation and no $transaction when the program is invalid.
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(
        mockPrismaService.program_courses.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should keep the link atomic: a failed link write rolls the update back', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-2' });
      // The link write fails mid-transaction.
      mockPrismaService.program_courses.createMany.mockRejectedValue(
        new Error('db write failed'),
      );

      await expect(
        service.update(
          'c-1',
          'tenant-1',
          {
            course_name: 'Updated',
            program_id: 'prog-2',
          } as any,
          'user-1',
        ),
      ).rejects.toThrow('db write failed');

      // The error propagates out of $transaction (which would roll back the
      // deleteMany in a real DB), so the course update never runs.
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.courses.update).not.toHaveBeenCalled();
    });

    it('should update course without program_id change', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.courses.update.mockResolvedValue({
        id: 'c-1',
        course_name: 'Updated',
      });
      mockPrismaService.courses.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.courses.findFirst.mockResolvedValue({
        id: 'c-1',
        course_name: 'Updated',
      });

      const result = await service.update(
        'c-1',
        'tenant-1',
        { course_name: 'Updated' } as any,
        'user-1',
      );

      expect(result.course_name).toBe('Updated');
      // No program link work and no transaction when program_id is absent.
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    // `assertNoCourseDependents` now counts through the LIVE DDL, and
    // `countLiveCascadeChildren` refuses a non-uuid parent rather than run an
    // unqualified count, so these use real uuids (as production always does —
    // `lockAcademicParent` casts `id::uuid` first).
    const COURSE_ID = '3f7c1a02-0000-4000-8000-000000000c01';
    const TENANT_ID = '3f7c1a02-1111-4111-8111-000000000001';

    it('should delete course with no dependents after verifying it exists', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: COURSE_ID });
      setCascadeCounts({});
      mockPrismaService.courses.deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.remove(COURSE_ID, TENANT_ID);

      expect(result.count).toBe(1);
    });

    it('should BLOCK the delete when student enrollments cascade off it (R9-10-sib)', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: COURSE_ID });
      // A bare deleteMany would cascade-wipe these students' grade/credits rows.
      setCascadeCounts({ 'student_course_enrollments.course_id': 5 });
      mockPrismaService.courses.deleteMany = jest.fn();

      await expect(service.remove(COURSE_ID, TENANT_ID)).rejects.toThrow(
        /Cannot delete course: 5 dependent record\(s\) \(5 student_course_enrollments\)/,
      );
      expect(mockPrismaService.courses.deleteMany).not.toHaveBeenCalled();
      // The count is tenant-qualified: Prisma is service_role and bypasses RLS,
      // so nothing else scopes it.
      expect(cascadeSql()).toContain('FILTER (WHERE tenant_id =');
      expect(cascadeValues()).toContain(TENANT_ID);
    });

    it('should BLOCK the delete when offerings/assignments cascade off it (R9-10-sib)', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: COURSE_ID });
      setCascadeCounts({
        'course_offerings.course_id': 1,
        'lms_assignments.course_id': 2,
      });
      mockPrismaService.courses.deleteMany = jest.fn();

      // 1 offering + 2 assignments = 3 dependents.
      await expect(service.remove(COURSE_ID, TENANT_ID)).rejects.toThrow(
        /Cannot delete course: 3 dependent record/,
      );
      expect(mockPrismaService.courses.deleteMany).not.toHaveBeenCalled();
    });

    it('should BLOCK the delete on a child no delegate count could ever see', async () => {
      // course_prerequisites has NO Prisma model, so the old
      // `tx.<table>.count()` guard was structurally blind to it and the cascade
      // erased the prerequisite chain with the API returning 200.
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: COURSE_ID });
      setCascadeCounts({ 'course_prerequisites.prerequisite_course_id': 4 });
      mockPrismaService.courses.deleteMany = jest.fn();

      await expect(service.remove(COURSE_ID, TENANT_ID)).rejects.toThrow(
        /Cannot delete course: 4 dependent record\(s\) \(4 course_prerequisites\)/,
      );
      expect(mockPrismaService.courses.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if course does not exist', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue(null);

      await expect(service.remove('bad-id', 'tenant-1')).rejects.toThrow(
        'Course not found',
      );
    });
  });
});
