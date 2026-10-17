import { PrismaService } from '../prisma/prisma.service';
import { listStatementStudentsPage } from './finance-student-pagination.helper';

/**
 * This helper shipped with no spec at all — 0% statement coverage — while being
 * the only pagination path behind the finance statement student picker. Its two
 * riskiest behaviours are the ones a missing test hides best: the tenant scope
 * on BOTH the page query and the count, and the display-name fallback that runs
 * whenever a student has no linked profile row.
 */
describe('listStatementStudentsPage', () => {
  const TENANT = 'tenant-1';

  const row = (over: Record<string, unknown> = {}) => ({
    id: 'student-1',
    admission_number: 'ADM-001',
    organization_id: 'school-1',
    first_name: 'Amara',
    last_name: 'Okonkwo',
    created_at: new Date('2026-01-01T00:00:00Z'),
    profiles: {
      full_name: 'Amara Okonkwo',
      email: 'amara@example.school',
    },
    ...over,
  });

  const prismaWith = (rows: unknown[], total = rows.length) =>
    ({
      students: {
        findMany: jest.fn().mockResolvedValue(rows),
        count: jest.fn().mockResolvedValue(total),
      },
    }) as unknown as PrismaService;

  it('scopes BOTH the page query and the total to the tenant, excluding soft-deleted students', async () => {
    // Prisma runs as service_role and bypasses RLS, so this WHERE is the only
    // thing keeping another school's roster out of the picker — and a count
    // scoped differently from the page would leak the other tenant's size.
    const prisma = prismaWith([row()]);
    await listStatementStudentsPage(prisma, TENANT, 50);

    const where = { tenant_id: TENANT, deleted_at: null };
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where }),
    );
    expect(prisma.students.count).toHaveBeenCalledWith({ where });
  });

  it('falls back to the student name when no profile row is linked', async () => {
    const prisma = prismaWith([row({ profiles: null })]);
    const page = await listStatementStudentsPage(prisma, TENANT, 50);

    expect(page.data[0].profiles).toEqual({
      full_name: 'Amara Okonkwo',
      email: '',
      school_id: null,
    });
  });

  it('prefers the profile full_name when one exists', async () => {
    const prisma = prismaWith([
      row({
        organization_id: 's2',
        profiles: { full_name: 'A. Okonkwo', email: 'a@x.io' },
      }),
    ]);
    const page = await listStatementStudentsPage(prisma, TENANT, 50);
    expect(page.data[0].profiles.full_name).toBe('A. Okonkwo');
    expect(page.data[0].profiles.school_id).toBe('s2');
  });

  it('does not depend on the pending profiles.school_id compatibility column', async () => {
    const prisma = prismaWith([row()]);
    await listStatementStudentsPage(prisma, TENANT, 10);

    const select = prisma.students.findMany.mock.calls[0][0].select;
    expect(select.organization_id).toBe(true);
    expect(select.profiles.select).toEqual({ full_name: true, email: true });
  });

  it.each([
    ['clamps above the ceiling to 100', 5000, 101],
    // `Number(limit) || 100` treats 0 and NaN as "unset" and falls back to the
    // 100 default; only a negative survives to be clamped up by Math.max.
    ['treats zero as unset and uses the default', 0, 101],
    [
      'treats a non-numeric limit as unset and uses the default',
      Number.NaN,
      101,
    ],
    ['clamps a negative up to the floor of 1', -10, 2],
  ])('%s', async (_label, limit, expectedTake) => {
    // take is limit+1 because the extra row is what tells the cursor page
    // whether another page exists.
    const prisma = prismaWith([row()]);
    await listStatementStudentsPage(prisma, TENANT, limit as number);
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: expectedTake }),
    );
  });

  it('orders by a stable compound key so a cursor page cannot repeat or skip a row', async () => {
    const prisma = prismaWith([row()]);
    await listStatementStudentsPage(prisma, TENANT, 10);
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('reports the tenant-wide total, not the size of the returned page', async () => {
    const prisma = prismaWith([row()], 417);
    const page = await listStatementStudentsPage(prisma, TENANT, 10);
    expect(page.meta.total).toBe(417);
  });
});
