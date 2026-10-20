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
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.organizations.findMany.mockResolvedValue([{ id: 'school-a' }]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgramEnrollmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(ProgramEnrollmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists enrollments scoped to the caller tenant in the dropdown shape', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    const rows = [
      {
        id: 'enr-1',
        registration_number: 'REG-001',
        students: { profiles: { full_name: 'Ada Lovelace' } },
        programs: { program_name: 'MSc Computer Science' },
      },
    ];
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue(rows);

    const result = await service.findAll('user-1');

    expect(result).toEqual({
      data: [
        {
          id: 'enr-1',
          registration_number: 'REG-001',
          students: { profiles: { full_name: 'Ada Lovelace' } },
          programs: { program_name: 'MSc Computer Science' },
        },
      ],
      meta: { total: 1, limit: 25, hasMore: false, nextCursor: null },
    });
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
    expect(arg).toEqual(
      expect.objectContaining({
        orderBy: { id: 'asc' },
        take: 26,
      }),
    );
    expect(arg.select).toEqual({
      id: true,
      registration_number: true,
      students: { select: { profiles: { select: { full_name: true } } } },
      programs: { select: { program_name: true } },
    });
  });

  it('honours limit and the after cursor, paging from the page window only', async () => {
    const row = (id: string) => ({
      id,
      registration_number: id,
      students: { profiles: { full_name: id } },
      programs: { program_name: 'P' },
    });
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue([
      row('e2'),
      row('e3'),
      row('e4'),
    ]);
    mockPrisma.student_program_enrollments.count.mockResolvedValue(9);
    const page = await service.findAll('user-1', { limit: 2, after: 'e1' });
    const arg =
      mockPrisma.student_program_enrollments.findMany.mock.calls.at(-1)[0];
    expect(arg.take).toBe(3);
    expect(arg.where.id).toEqual({ gt: 'e1' });
    expect(page.data.map((r: { id: string }) => r.id)).toEqual(['e2', 'e3']);
    expect(page.meta).toEqual({
      total: 9,
      limit: 2,
      hasMore: true,
      nextCursor: 'e3',
    });
  });

  it('requires student and program in the same school inside the page query and the total', async () => {
    mockPrisma.organizations.findMany.mockResolvedValue([
      { id: 'school-a' },
      { id: 'school-b' },
    ]);
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue([]);
    await service.findAll('user-1');
    const sameSchool = [
      {
        students: { organization_id: 'school-a' },
        programs: { organization_id: 'school-a' },
      },
      {
        students: { organization_id: 'school-b' },
        programs: { organization_id: 'school-b' },
      },
    ];
    expect(mockPrisma.organizations.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't-1' },
      select: { id: true },
    });
    expect(
      mockPrisma.student_program_enrollments.findMany.mock.calls.at(-1)[0].where
        .OR,
    ).toEqual(sameSchool);
    expect(
      mockPrisma.student_program_enrollments.count.mock.calls.at(-1)[0].where
        .OR,
    ).toEqual(sameSchool);
  });

  it('restricts a school-scoped caller to its own schools and returns an empty page for none', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue([]);
    await service.findAll('user-1');
    expect(mockPrisma.organizations.findMany).not.toHaveBeenCalled();
    expect(
      mockPrisma.student_program_enrollments.findMany.mock.calls.at(-1)[0].where
        .OR,
    ).toEqual([
      {
        students: { organization_id: 'school-b' },
        programs: { organization_id: 'school-b' },
      },
    ]);

    mockPrisma.student_program_enrollments.findMany.mockClear();
    mockPrisma.organizations.findMany.mockResolvedValue([]);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const empty = await service.findAll('user-1');
    expect(empty.data).toEqual([]);
    expect(empty.meta.hasMore).toBe(false);
    expect(
      mockPrisma.student_program_enrollments.findMany,
    ).not.toHaveBeenCalled();
  });

  it('caps an oversized limit at 100 rows', async () => {
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue([]);
    await service.findAll('user-1', { limit: 5000 });
    expect(
      mockPrisma.student_program_enrollments.findMany.mock.calls.at(-1)[0].take,
    ).toBe(101);
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.findAll('user-1')).rejects.toThrow(ForbiddenException);
    expect(
      mockPrisma.student_program_enrollments.findMany,
    ).not.toHaveBeenCalled();
  });
});
