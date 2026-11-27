import { LocalePolicyRefusalException } from './locale-policy-request';
import {
  archiveSubjectEffect,
  createSubjectEffect,
  supersedeSubjectEffect,
} from './locale-policy-subject-effects.helper';
import { findSubjectVersion } from './locale-policy-subject.helper';

jest.mock('./locale-policy-level-structure.helper', () => ({
  schoolInstitutionType: jest.fn().mockResolvedValue('SECONDARY'),
  admittedVariant: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('./locale-policy-subject.helper', () => ({
  assertNoActiveDuplicate: jest.fn().mockResolvedValue(undefined),
  closeActiveVersion: jest.fn().mockResolvedValue(undefined),
  findSubjectVersion: jest.fn(),
  normalisedName: (name: string) => name.trim().toLowerCase(),
  subjectAudit: jest.fn().mockResolvedValue(undefined),
  toSubjectDto: (row: { id: string }) => ({ id: row.id }),
}));

const scope = {
  tenantId: 'tenant-test-1',
  organizationId: 'org-test-1',
  actorId: 'actor-1',
};

describe('subject effects', () => {
  const tx = {
    academic_subject_versions: {
      create: jest.fn(async ({ data }: { data: { id?: string } }) => ({
        id: 'row-1',
        ...data,
      })),
    },
  };

  it('creates version 1 inside the school', async () => {
    const dto = await createSubjectEffect(
      tx as never,
      scope,
      {
        code: ' MAT ',
        name: ' Maths ',
        curriculum_version: ' 2026 ',
        schema_variant_id: 'var-1',
      } as never,
      'mat',
    );
    expect(dto).toEqual({ id: 'row-1' });
    expect(tx.academic_subject_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-test-1',
          organization_id: 'org-test-1',
          version_no: 1,
          code_normalized: 'mat',
        }),
      }),
    );
  });

  it('supersedes an active version and refuses an archived one', async () => {
    (findSubjectVersion as jest.Mock).mockResolvedValue({
      id: 'prior-1',
      status: 'active',
      subject_key: 'key-1',
      code: 'MAT',
      code_normalized: 'mat',
      version_no: 1,
    });
    const next = await supersedeSubjectEffect(tx as never, scope, 'prior-1', {
      name: 'Mathematics',
      curriculum_version: '2027',
      schema_variant_id: 'var-1',
      base_version_no: 1,
    } as never);
    expect(next).toEqual({ id: 'row-1' });
    expect(
      tx.academic_subject_versions.create.mock.calls.at(-1)[0].data,
    ).toMatchObject({ version_no: 2, prior_version_id: 'prior-1' });

    (findSubjectVersion as jest.Mock).mockResolvedValueOnce({
      status: 'archived',
    });
    await expect(
      supersedeSubjectEffect(tx as never, scope, 'prior-1', {} as never),
    ).rejects.toBeInstanceOf(LocalePolicyRefusalException);
  });

  it('archives the current version', async () => {
    (findSubjectVersion as jest.Mock)
      .mockResolvedValueOnce({ status: 'active', id: 'prior-1' })
      .mockResolvedValueOnce({ status: 'archived', id: 'prior-1' });
    await expect(
      archiveSubjectEffect(tx as never, scope, 'prior-1', 1),
    ).resolves.toEqual({ id: 'prior-1' });
    (findSubjectVersion as jest.Mock).mockResolvedValueOnce({
      status: 'archived',
    });
    await expect(
      archiveSubjectEffect(tx as never, scope, 'prior-1', 1),
    ).rejects.toBeInstanceOf(LocalePolicyRefusalException);
  });
});
