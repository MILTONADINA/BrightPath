import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyRefusalException } from './locale-policy-request';
import {
  archiveSubjectEffect,
  createSubjectEffect,
  supersedeSubjectEffect,
} from './locale-policy-subject-effects.helper';
import { deriveSubject } from './locale-policy-derived-rows.helper';
import { findSubjectVersion } from './locale-policy-subject.helper';

// The derived `subjects` row is proven on a database (FR-001.derived-rows).
jest.mock('./locale-policy-derived-rows.helper', () => ({
  assertNotAfterToday: jest.fn().mockResolvedValue(undefined),
  deriveSubject: jest.fn().mockResolvedValue(undefined),
  retireDerivedSubject: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('./locale-policy-level-structure.helper', () => ({
  ...jest.requireActual('./locale-policy-level-structure.helper'),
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

const VARIANT_ID = '4f1c2b3a-9d8e-4c7b-8a6f-123456789abc';

describe('subject effects', () => {
  const create = jest.fn(async ({ data }: { data: { id?: string } }) => ({
    id: 'row-1',
    ...data,
  }));
  const tx: Parameters<typeof createSubjectEffect>[0] = Object.assign(
    Object.create(PrismaService.prototype),
    { academic_subject_versions: { create } },
  );

  it('creates version 1 inside the school, in force from its school date', async () => {
    const createDto: Parameters<typeof createSubjectEffect>[2] = {
      intent_id: 'intent-subject-0001',
      organization_id: 'org-test-1',
      code: ' MAT ',
      name: ' Maths ',
      curriculum_version: ' 2026 ',
      schema_variant_id: VARIANT_ID,
      effective_from: '2027-01-01',
    };
    const dto = await createSubjectEffect(tx, scope, createDto, 'mat');
    expect(dto).toEqual({ id: 'row-1' });
    expect(deriveSubject).toHaveBeenCalledWith(
      tx,
      scope,
      expect.objectContaining({ id: 'row-1', code: 'MAT' }),
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-test-1',
          organization_id: 'org-test-1',
          version_no: 1,
          code_normalized: 'mat',
          effective_from: new Date('2027-01-01T00:00:00.000Z'),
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
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
    });
    const supersedeDto: Parameters<typeof supersedeSubjectEffect>[3] = {
      intent_id: 'intent-subject-0002',
      name: 'Mathematics',
      curriculum_version: '2027',
      schema_variant_id: VARIANT_ID,
      base_version_no: 1,
      effective_from: '2027-01-01',
    };
    const next = await supersedeSubjectEffect(
      tx,
      scope,
      'prior-1',
      supersedeDto,
    );
    expect(next).toEqual({ id: 'row-1' });
    expect(create.mock.calls.at(-1)[0].data).toMatchObject({
      version_no: 2,
      prior_version_id: 'prior-1',
      effective_from: new Date('2027-01-01T00:00:00.000Z'),
    });

    (findSubjectVersion as jest.Mock).mockResolvedValueOnce({
      status: 'archived',
    });
    await expect(
      supersedeSubjectEffect(tx, scope, 'prior-1', supersedeDto),
    ).rejects.toBeInstanceOf(LocalePolicyRefusalException);
  });

  it('refuses a supersede whose school date is not after the current version start', async () => {
    (findSubjectVersion as jest.Mock).mockResolvedValueOnce({
      id: 'prior-1',
      status: 'active',
      effective_from: new Date('2027-01-01T00:00:00.000Z'),
    });
    const sameDayDto: Parameters<typeof supersedeSubjectEffect>[3] = {
      intent_id: 'intent-subject-0003',
      name: 'Mathematics',
      curriculum_version: '2027',
      schema_variant_id: VARIANT_ID,
      base_version_no: 1,
      effective_from: '2027-01-01',
    };
    await expect(
      supersedeSubjectEffect(tx, scope, 'prior-1', sameDayDto),
    ).rejects.toMatchObject({ refusal: 'EFFECTIVE_DATE_NOT_AFTER_CURRENT' });
  });

  it('archives the current version, ending it on the school date given', async () => {
    (findSubjectVersion as jest.Mock)
      .mockResolvedValueOnce({
        status: 'active',
        id: 'prior-1',
        effective_from: new Date('2026-01-01T00:00:00.000Z'),
      })
      .mockResolvedValueOnce({ status: 'archived', id: 'prior-1' });
    await expect(
      archiveSubjectEffect(tx, scope, 'prior-1', 1, '2026-06-30'),
    ).resolves.toEqual({ id: 'prior-1' });
    (findSubjectVersion as jest.Mock).mockResolvedValueOnce({
      status: 'archived',
    });
    await expect(
      archiveSubjectEffect(tx, scope, 'prior-1', 1, '2026-06-30'),
    ).rejects.toBeInstanceOf(LocalePolicyRefusalException);
  });
});
