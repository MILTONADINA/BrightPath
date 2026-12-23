import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn().mockResolvedValue([]),
}));

/**
 * attendance-7 (INV-TRUTH-006): the markable-classes feed used to walk every
 * class of the tenant for any caller. It now predicates the tenant, the
 * schools of the caller's live marking grants (read by the route guard from the
 * grant store) and the current academic year, and answers a cursor page.
 */
describe('attendance-7: markable-classes feed is scoped, never tenant-wide', () => {
  function build(classes: Array<{ id: string }>) {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      classes: {
        findMany: jest.fn(
          (args: { where: { id?: { gt?: string } }; take: number }) =>
            Promise.resolve(
              classes
                .filter((c) => !args.where.id?.gt || c.id > args.where.id.gt)
                .slice(0, args.take),
            ),
        ),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-a' }) },
      class_sections: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return {
      prisma,
      service: new AttendanceMarkableClassesService(prisma as never),
    };
  }

  const at = (...schools: string[]) =>
    schools.map((organizationId) => ({
      organizationId,
      role: 'teacher',
    })) as never;

  const root = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'markable-scope-spec-root-0123456789abcdef';
  });
  afterAll(() => {
    if (root === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = root;
  });

  it('matches no school for a caller with no grant', async () => {
    const { prisma, service } = build([]);
    await service.findPage('teacher-a', 'tenant-a', at(), 100);
    expect(prisma.classes.findMany.mock.calls[0][0].where).toMatchObject({
      OR: [
        { organization_id: { in: [] } },
        { organization_id: { in: [] } },
      ],
    });
  });

  it('predicates tenant, granted schools and the current academic year', async () => {
    const { prisma, service } = build([{ id: 'c-1' }]);
    await service.findPage(
      'teacher-a',
      'tenant-a',
      at('school-a', 'school-c'),
      100,
    );
    expect(prisma.classes.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-a',
      OR: [
        { organization_id: { in: [] } },
        { organization_id: { in: ['school-a', 'school-c'] } },
      ],
      academic_years: { tenant_id: 'tenant-a', is_current: true },
    });
  });

  it('answers a cursor page: a caller that ignores the cursor gets page one and a truthful more-exist signal', async () => {
    const classes = Array.from({ length: 5 }, (_, i) => ({ id: `c-${i}` }));
    const { service } = build(classes);
    const page = (cursor?: string) =>
      service.findPage('teacher-a', 'tenant-a', at('school-a'), 2, cursor);

    const first = await page();
    expect(first.data).toEqual([{ id: 'c-0' }, { id: 'c-1' }]);
    expect(first.meta).toEqual({
      limit: 2,
      hasMore: true,
      nextCursor: expect.any(String),
    });

    const second = await page(first.meta.nextCursor ?? undefined);
    expect(second.data).toEqual([{ id: 'c-2' }, { id: 'c-3' }]);
    expect(second.meta.nextCursor).toEqual(expect.any(String));

    const last = await page(second.meta.nextCursor ?? undefined);
    expect(last.data).toEqual([{ id: 'c-4' }]);
    expect(last.meta).toEqual({
      limit: 2,
      hasMore: false,
      nextCursor: null,
    });
  });
});
