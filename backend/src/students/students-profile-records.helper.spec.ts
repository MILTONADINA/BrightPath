import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import {
  getStudentAchievements,
  getStudentCertificates,
} from './students-profile-records.helper';

/**
 * A student's certificates and achievements are listed only while the student
 * is live and in the caller's tenant (INV-TENANCY-013). The fake evaluates the
 * WHERE the helper sends, so a dropped tenant or `deleted_at` predicate lets
 * the hostile row through.
 */
const A = 'tenant-a';
const live = { tenant_id: A, deleted_at: null };
const record = (id: string, student_id: string, students: Row, tenant = A) => ({
  id,
  student_id,
  tenant_id: tenant,
  students,
});
const rows: Row[] = [
  record('own', 'stu-1', live),
  record('gone', 'stu-gone', { tenant_id: A, deleted_at: new Date() }),
  record('foreign-student', 'stu-1', {
    tenant_id: 'tenant-b',
    deleted_at: null,
  }),
  record('foreign-row', 'stu-1', live, 'tenant-b'),
  record('other-student', 'stu-2', live),
];
const table = () => ({
  findMany: jest.fn(async ({ where }: { where: Row }) =>
    rows.filter((row) => matches(row, where)),
  ),
  count: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)).length,
  ),
});
const prisma = asPrisma({
  student_certificates: table(),
  student_achievements: table(),
});

describe.each([
  ['getStudentCertificates', getStudentCertificates],
  ['getStudentAchievements', getStudentAchievements],
] as const)('%s', (_name, read) => {
  const ids = async (student: string, tenant = A) =>
    ((await read(prisma, student, tenant)).data as Row[]).map((row) => row.id);

  it('lists the live student own records', async () => {
    await expect(ids('stu-1')).resolves.toEqual(['own']);
  });

  it('lists nothing for a soft-deleted student', async () => {
    await expect(ids('stu-gone')).resolves.toEqual([]);
  });

  it('never crosses the tenant, by row or by student', async () => {
    await expect(ids('stu-1', 'tenant-b')).resolves.toEqual([]);
    await expect(ids('stu-1', 'tenant-c')).resolves.toEqual([]);
  });
});
