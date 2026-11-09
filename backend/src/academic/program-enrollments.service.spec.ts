import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ProgramEnrollmentsService', () => {
  let service: ProgramEnrollmentsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findMany: jest.fn() },
    student_program_enrollments: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(1),
    },
  };

  beforeEach(async () => {
    mockPrisma.organizations.findMany.mockResolvedValue([{ id: 'school-a' }]);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgramEnrollmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(ProgramEnrollmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('INV-TRUTH-004: 501 rows give a page of 100 with hasMore, not a silently capped list', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    const rows = Array.from({ length: 501 }, (_, i) => ({
      id: `enr-${i}`,
      registration_number: `R${String(i).padStart(4, '0')}`,
      students: {
        organization_id: 'school-a',
        profiles: { full_name: `Student ${i}` },
      },
      programs: { organization_id: 'school-a', program_name: 'Biology' },
    }));
    mockPrisma.student_program_enrollments.findMany.mockImplementationOnce(
      async (args: { take: number }) => rows.slice(0, args.take),
    );
    mockPrisma.student_program_enrollments.count.mockResolvedValueOnce(501);

    const result = await service.findAll('user-1');

    expect(result.data).toHaveLength(100);
    expect(result.meta).toMatchObject({
      total: 501,
      limit: 100,
      hasMore: true,
    });
    expect(result.meta.nextCursor).toEqual(expect.any(String));
  });

  it('lists enrollments scoped to the caller tenant in the dropdown shape', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    const rows = [
      {
        id: 'enr-1',
        registration_number: 'REG-001',
        students: {
          organization_id: 'school-a',
          profiles: { full_name: 'Ada Lovelace' },
        },
        programs: {
          organization_id: 'school-a',
          program_name: 'MSc Computer Science',
        },
      },
    ];
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue(rows);

    const result = await service.findAll('user-1');

    expect(result.data).toEqual([
      {
        id: 'enr-1',
        registration_number: 'REG-001',
        students: { profiles: { full_name: 'Ada Lovelace' } },
        programs: { program_name: 'MSc Computer Science' },
      },
    ]);
    const arg =
      mockPrisma.student_program_enrollments.findMany.mock.calls[0][0];
    // The retained program-enrollment history must not make a soft-deleted
    // student selectable for a brand-new research project.
    expect(arg.where).toEqual({
      tenant_id: 't-1',
      students: { deleted_at: null },
      OR: [
        {
          students: { organization_id: 'school-a' },
          programs: { organization_id: 'school-a' },
        },
      ],
    });
    expect(arg.select).toEqual({
      id: true,
      registration_number: true,
      created_at: true,
      students: { select: { profiles: { select: { full_name: true } } } },
      programs: { select: { program_name: true } },
    });
  });

  it('INV-TRUTH-004: the same-school predicate bounds page and total, never post-filters', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);
    // Interleaved by registration_number: 7 school-a rows, 5 school-b rows and
    // 2 cross-school rows (student in A, program in B).
    const layout = 'abxabaxabbabab'.split('');
    const table = layout.map((kind, i) => ({
      id: `enr-${String(i).padStart(2, '0')}`,
      registration_number: `R${String(i).padStart(2, '0')}`,
      created_at: new Date(2026, 0, 1),
      studentOrg: kind === 'b' ? 'school-b' : 'school-a',
      programOrg: kind === 'a' ? 'school-a' : 'school-b',
      deleted: false,
    }));
    type Branch = {
      students: { organization_id?: string };
      programs: { organization_id?: string };
    };
    const matching = (where: { OR: Branch[] }) =>
      table.filter((r) =>
        where.OR.some(
          (b) =>
            (b.students.organization_id ?? r.studentOrg) === r.studentOrg &&
            (b.programs.organization_id ?? r.programOrg) === r.programOrg,
        ),
      );
    const shape = (r: (typeof table)[number]) => ({
      id: r.id,
      registration_number: r.registration_number,
      created_at: r.created_at,
      students: { profiles: { full_name: `S ${r.id}` } },
      programs: { program_name: 'P' },
    });
    mockPrisma.student_program_enrollments.findMany.mockImplementation(
      async (args: {
        where: { OR: Branch[] };
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const rows = matching(args.where);
        const start = args.cursor
          ? rows.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0)
          : 0;
        return rows.slice(start, start + args.take).map(shape);
      },
    );
    mockPrisma.student_program_enrollments.count.mockImplementation(
      async (args: { where: { OR: Branch[] } }) => matching(args.where).length,
    );
    const expected = table
      .filter((r) => r.studentOrg === 'school-a' && r.programOrg === 'school-a')
      .map((r) => r.id);
    expect(expected.length).toBeGreaterThan(3);

    const first = await service.findAll('user-1', { limit: 3 });

    expect(first.data).toHaveLength(3);
    expect(first.meta).toMatchObject({
      total: expected.length,
      limit: 3,
      hasMore: true,
    });
    const seen = first.data.map((r) => r.id);
    let next = first.meta.nextCursor;
    while (next) {
      const page = await service.findAll('user-1', { limit: 3, after: next });
      seen.push(...page.data.map((r) => r.id));
      next = page.meta.nextCursor;
    }
    expect(seen).toEqual(expected);
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.findAll('user-1')).rejects.toThrow(ForbiddenException);
    expect(
      mockPrisma.student_program_enrollments.findMany,
    ).not.toHaveBeenCalled();
  });
});
