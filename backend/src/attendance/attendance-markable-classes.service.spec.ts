import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';

describe('AttendanceMarkableClassesService', () => {
  const prisma = {
    ...captureGrantStore([{ organizationId: 'school-a' }]),
    classes: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    user_roles: { findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    class_sections: { findMany: jest.fn() },
    class_subjects: { findFirst: jest.fn() },
  };
  let service: AttendanceMarkableClassesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AttendanceMarkableClassesService(prisma as never);
    prisma.classes.findMany.mockResolvedValue([
      { id: 'class-homeroom' },
      { id: 'class-subject' },
      { id: 'class-foreign-school' },
    ]);
    prisma.classes.findFirst.mockImplementation(
      ({ where }: { where: { id: string } }) =>
        Promise.resolve({
          class_teacher_id:
            where.id === 'class-homeroom' ? 'staff-a' : 'staff-other',
          organization_id:
            where.id === 'class-foreign-school' ? 'school-b' : 'school-a',
        }),
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-a' });
    prisma.class_sections.findMany.mockResolvedValue([]);
    prisma.class_subjects.findFirst.mockImplementation(
      ({ where }: { where: { class_sections: { class_id: string } } }) =>
        Promise.resolve(
          where.class_sections.class_id === 'class-subject'
            ? { id: 'subject-assignment' }
            : null,
        ),
    );
  });

  it('returns only IDs accepted by the canonical attendance write guard', async () => {
    const result = await service.findPage(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      1,
      100,
    );

    expect(result).toEqual({
      data: [{ id: 'class-homeroom' }, { id: 'class-subject' }],
      meta: { page: 1, limit: 100, hasMore: false, nextCursor: null },
    });
    expect(prisma.classes.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a',
        organization_id: { in: ['school-a'] },
        academic_years: { tenant_id: 'tenant-a', is_current: true },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
  });

  it('keeps scan pagination explicit even when a page has no markable IDs', async () => {
    prisma.classes.findMany.mockResolvedValue(
      Array.from({ length: 3 }, (_, index) => ({ id: `foreign-${index}` })),
    );
    prisma.classes.findFirst.mockResolvedValue({
      class_teacher_id: 'staff-other',
      organization_id: 'school-b',
    });

    const result = await service.findPage(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      1,
      2,
    );

    expect(result).toEqual({
      data: [],
      meta: { page: 1, limit: 2, hasMore: false, nextCursor: null },
    });
    // Offset pages are refused: a later page is reached only by a continuation cursor.
    await expect(
      service.findPage('teacher-a', 'tenant-a', ['teacher'], 2, 2),
    ).rejects.toMatchObject({ code: ErrorCode.PAGE_CURSOR_INVALID });
  });

  it('continues scanning when an earlier raw batch is unauthorized', async () => {
    prisma.classes.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 100 }, (_, index) => ({ id: `foreign-${index}` })),
      )
      .mockResolvedValueOnce([
        { id: 'class-valid-a' },
        { id: 'class-valid-b' },
      ]);
    prisma.classes.findFirst.mockImplementation(
      ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id.startsWith('class-valid')
            ? { class_teacher_id: 'staff-a', organization_id: 'school-a' }
            : { class_teacher_id: 'staff-other', organization_id: 'school-b' },
        ),
    );

    const result = await service.findPage(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      1,
      2,
    );

    expect(result).toEqual({
      data: [{ id: 'class-valid-a' }, { id: 'class-valid-b' }],
      meta: { page: 1, limit: 2, hasMore: false, nextCursor: null },
    });
    expect(prisma.classes.findMany).toHaveBeenNthCalledWith(2, {
      where: {
        tenant_id: 'tenant-a',
        organization_id: { in: ['school-a'] },
        academic_years: { tenant_id: 'tenant-a', is_current: true },
        id: { gt: 'foreign-99' },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
  });

  // C2: the actor's role rows are a per-caller fact. Resolving them once per
  // candidate class made a page of N classes cost N role-row queries.
  it('resolves the caller role rows once for the whole candidate scan', async () => {
    await service.findPage('teacher-a', 'tenant-a', ['teacher'], 1, 100);

    expect(prisma.classes.findFirst.mock.calls.length).toBeGreaterThan(1);
    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(1);
  });
});
