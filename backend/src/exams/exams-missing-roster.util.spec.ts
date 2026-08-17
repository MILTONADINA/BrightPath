import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { fetchMissingRosterPage } from './exams-missing-roster.util';

/**
 * This feeds "which students are missing grades", so a wrong page shape quietly
 * changes who a teacher is told to chase. The two failure modes worth pinning:
 * a roster that silently omits withdrawn-but-still-enrolled statuses, and a
 * cursor page that skips or repeats a student at the boundary.
 */
describe('fetchMissingRosterPage', () => {
  const TENANT = 'tenant-1';
  const SECTION = 'section-1';

  const makePrisma = () =>
    ({
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    }) as unknown as PrismaService;

  const argsOf = (prisma: PrismaService) =>
    (
      prisma.student_enrollments.findMany as unknown as jest.Mock
    ).mock.calls[0][0];

  it('scopes the roster to the tenant, the section and live enrolments', async () => {
    const prisma = makePrisma();

    await fetchMissingRosterPage(prisma, TENANT, SECTION, null);

    expect(argsOf(prisma).where).toEqual({
      deleted_at: null,
      tenant_id: TENANT,
      status: { in: ENROLLED_STATUSES },
      class_section_id: SECTION,
    });
  });

  it('excludes soft-deleted enrolments', async () => {
    // A withdrawn student must not be reported as "missing a grade" forever.
    const prisma = makePrisma();
    await fetchMissingRosterPage(prisma, TENANT, SECTION, null);
    expect(argsOf(prisma).where.deleted_at).toBeNull();
  });

  it('orders by id and bounds the page so a large class cannot be unbounded', async () => {
    const prisma = makePrisma();

    await fetchMissingRosterPage(prisma, TENANT, SECTION, null);

    const args = argsOf(prisma);
    expect(args.orderBy).toEqual({ id: 'asc' });
    expect(args.take).toBe(500);
  });

  it('omits cursor paging entirely on the first page', async () => {
    const prisma = makePrisma();

    await fetchMissingRosterPage(prisma, TENANT, SECTION, null);

    const args = argsOf(prisma);
    // Passing skip:1 with no cursor would drop the very first student.
    expect(args.cursor).toBeUndefined();
    expect(args.skip).toBeUndefined();
  });

  it('skips exactly the cursor row on a continuation page', async () => {
    const prisma = makePrisma();

    await fetchMissingRosterPage(prisma, TENANT, SECTION, 'enr-500');

    const args = argsOf(prisma);
    // skip:1 + cursor is what makes the boundary row appear once, not twice.
    expect(args.cursor).toEqual({ id: 'enr-500' });
    expect(args.skip).toBe(1);
  });

  it('projects the identity fields the missing-grades report renders', async () => {
    const prisma = makePrisma();

    await fetchMissingRosterPage(prisma, TENANT, SECTION, null);

    expect(argsOf(prisma).select).toMatchObject({
      id: true,
      student_id: true,
      students: {
        select: {
          admission_number: true,
          profiles: { select: { full_name: true } },
        },
      },
    });
  });

  it('returns the delegate rows unchanged', async () => {
    const rows = [
      {
        id: 'enr-1',
        student_id: 'stu-1',
        students: {
          admission_number: 'ADM-1',
          profiles: { full_name: 'Tagged Student' },
        },
      },
    ];
    const prisma = makePrisma();
    (
      prisma.student_enrollments.findMany as unknown as jest.Mock
    ).mockResolvedValue(rows);

    await expect(
      fetchMissingRosterPage(prisma, TENANT, SECTION, null),
    ).resolves.toEqual(rows);
  });
});
