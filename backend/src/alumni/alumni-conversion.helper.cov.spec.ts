import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { createAlumniIdentity } from './alumni-conversion.helper';

describe('createAlumniIdentity', () => {
  const scope = { tenantWide: true, organizationIds: [] as string[] };

  it('creates version 1 in the student leaf and refuses a missing leaf', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1', organization_id: 'org-test-1' }) },
      alumni: { create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => data) },
    };
    const created = await createAlumniIdentity(
      prisma as never,
      { tenant_id: 'tenant-test-1', student_id: 'stu-1', full_name: 'Ada' } as never,
      scope,
    );
    expect(created).toMatchObject({ organization_id: 'org-test-1', identity_version: 1, is_contactable: false, full_name: 'Ada' });
    expect(prisma.students.findFirst.mock.calls[1][0].where).toMatchObject({ tenant_id: 'tenant-test-1', id: 'stu-1' });

    prisma.students.findFirst.mockResolvedValue({ id: 'stu-1', organization_id: null });
    await expect(
      createAlumniIdentity(prisma as never, { tenant_id: 'tenant-test-1', student_id: 'stu-1' } as never, scope),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_AGGREGATE_INCOMPLETE });
  });

  it('keeps the leaf predicate when the caller is not tenant-wide', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1', organization_id: 'org-test-1' }) },
      alumni: { create: jest.fn(async ({ data }: { data: unknown }) => data) },
    };
    await createAlumniIdentity(
      prisma as never,
      { tenant_id: 'tenant-test-1', student_id: 'stu-1' } as never,
      { tenantWide: false, organizationIds: ['org-test-1'] },
    );
    expect(prisma.students.findFirst.mock.calls.at(-1)[0].where.organization_id).toEqual({ in: ['org-test-1'] });
    await expect(
      createAlumniIdentity(prisma as never, { tenant_id: 't', student_id: 's', degree_obtained: 'BSc' } as never, scope),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
