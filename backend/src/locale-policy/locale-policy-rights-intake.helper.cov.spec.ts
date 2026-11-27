import {
  attemptAuthority,
  intakeCaseState,
  resolveSubjectRef,
  schoolInTenant,
} from './locale-policy-rights-intake.helper';

describe('locale policy rights intake helpers', () => {
  it('resolves a subject only inside the tenant and school', async () => {
    const tx = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    };
    await expect(
      resolveSubjectRef(tx as never, 'tenant-test-1', 'org-test-1', '  ADM-1 '),
    ).resolves.toBe('stu-1');
    expect(tx.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-test-1',
          organization_id: 'org-test-1',
          admission_number: 'ADM-1',
        },
      }),
    );
    tx.students.findFirst.mockResolvedValueOnce(null);
    await expect(
      resolveSubjectRef(tx as never, 'tenant-test-1', 'org-test-1', 'missing'),
    ).resolves.toBeNull();
  });

  it('checks the school and names the waiting case state', async () => {
    const tx = {
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-test-1' }),
      },
    };
    await expect(
      schoolInTenant(tx as never, 'tenant-test-1', 'org-test-1'),
    ).resolves.toBe(true);
    tx.organizations.findFirst.mockResolvedValueOnce(null);
    await expect(
      schoolInTenant(tx as never, 'tenant-test-1', 'org-test-1'),
    ).resolves.toBe(false);
    expect(
      intakeCaseState({
        subjectResolved: true,
        anyVerified: true,
        jurisdictionConfigured: false,
      }),
    ).toBe('jurisdiction_pending');
    expect(
      intakeCaseState({
        subjectResolved: false,
        anyVerified: true,
        jurisdictionConfigured: true,
      }),
    ).toBe('subject_unresolved');
    expect(
      intakeCaseState({
        subjectResolved: true,
        anyVerified: false,
        jurisdictionConfigured: true,
      }),
    ).toBe('awaiting_verification');
    expect(
      intakeCaseState({
        subjectResolved: true,
        anyVerified: true,
        jurisdictionConfigured: true,
      }),
    ).toBe('open');
    expect(attemptAuthority(null, 'verified' as never)).toBe('unverified');
    expect(attemptAuthority('stu-1', 'verified' as never)).toBe('verified');
  });
});
