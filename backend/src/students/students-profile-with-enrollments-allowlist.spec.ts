import { StudentsProfileService } from './students-profile.service';

/**
 * students-F1 (INV-TENANCY-013 allowlist parity): the with-enrollments read
 * returns an explicit scalar allowlist so legacy `students.notes` cannot
 * escape, exactly like getByProfile (student-by-profile-select.ts).
 */
describe('students-F1: getByProfileWithEnrollments never exposes students.notes', () => {
  const read = async (
    method: 'getByProfile' | 'getByProfileWithEnrollments',
  ) => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { students: { findFirst } };
    await new StudentsProfileService(prisma as never)[method](
      'profile-1',
      'tenant-1',
    );
    return findFirst.mock.calls[0][0] as {
      where: Record<string, unknown>;
      select?: Record<string, unknown>;
      include?: unknown;
    };
  };

  it('reads an explicit scalar allowlist, not a bare include', async () => {
    const args = await read('getByProfileWithEnrollments');
    expect(args.include).toBeUndefined();
    expect(args.select).toBeDefined();
    expect(args.select?.notes).not.toBe(true);
    expect(args.select?.national_id).toBe(true);
  });

  it('keeps the tenant-scoped enrollments with their academic year', async () => {
    const args = await read('getByProfileWithEnrollments');
    const enrollments = args.select?.student_enrollments as {
      where: { tenant_id: string; deleted_at: null };
      include: Record<string, unknown>;
    };
    expect(enrollments.where.tenant_id).toBe('tenant-1');
    expect(enrollments.where.deleted_at).toBeNull();
    expect(enrollments.include.academic_years).toBe(true);
    expect(enrollments.include.class_sections).toBeDefined();
    expect(args.where.tenant_id).toBe('tenant-1');
  });

  it('positive control: getByProfile reads an allowlist without notes', async () => {
    const args = await read('getByProfile');
    expect(args.select).toBeDefined();
    expect(args.select?.notes).not.toBe(true);
  });
});
