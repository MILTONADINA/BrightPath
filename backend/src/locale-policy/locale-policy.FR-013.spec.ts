import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { normaliseSubjectCode } from '../common/graph-locale-policy-policy-helper';
import {
  actorInSchool,
  mockPrisma,
  SCHOOL,
  SIBLING_SCHOOL,
  SUBJECT,
  subjectRow,
  TENANT,
  VARIANT,
  withSchoolAndVariant,
  pinToday,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyRefusalException } from './locale-policy-request';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

/**
 * FR-013 (BP-ACADEMIC-SUBJECT-001): create/supersede one school subject
 * definition. Duplicate code/name, curriculum-version change and in-use archive
 * preserve referenced history and school scope.
 */
const createBody = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-subject-01',
  organization_id: SCHOOL,
  code: ' Math ',
  name: 'Mathematics',
  curriculum_version: '2027',
  schema_variant_id: VARIANT,
  effective_from: '2027-01-01',
  ...over,
});

const refusalOf = async (promise: Promise<unknown>) => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(LocalePolicyRefusalException);
  return (error as LocalePolicyRefusalException).refusal;
};

pinToday();

describe('FR-013 school-scoped, versioned subject definitions', () => {
  it('[BP-ACADEMIC-SUBJECT-001 FR-013] normalises code case and surrounding whitespace before the uniqueness check', () => {
    expect(normaliseSubjectCode(' MATH ')).toEqual({ ok: true, value: 'math' });
    expect(normaliseSubjectCode('máth').ok).toBe(true);
    expect(normaliseSubjectCode('  ').ok).toBe(false);
  });

  it('[BP-ACADEMIC-SUBJECT-001 FR-013] refuses a duplicate active code or name in the same school', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst.mockResolvedValue({
      id: 'existing',
    });
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    expect(await refusalOf(service.create(actorInSchool(), createBody()))).toBe(
      'SUBJECT_DUPLICATE',
    );
    expect(db.academic_subject_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'active',
          OR: [{ code_normalized: 'math' }, { name_normalized: 'mathematics' }],
        }),
      }),
    );
    expect(db.academic_subject_versions.create).not.toHaveBeenCalled();
  });

  it('[BP-ACADEMIC-SUBJECT-001 FR-013] maps a concurrent unique-index race to the same duplicate refusal', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    expect(await refusalOf(service.create(actorInSchool(), createBody()))).toBe(
      'SUBJECT_DUPLICATE',
    );
  });

  it('[BP-ACADEMIC-SUBJECT-001 FR-013] supersedes into N+1 with the same subject key and code, keeping N', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(null);
    db.academic_subject_versions.create.mockResolvedValue(
      subjectRow({ id: 'v2', version_no: 2, prior_version_id: SUBJECT }),
    );
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    await service.supersede(actorInSchool(), SUBJECT, SCHOOL, {
      intent_id: 'intent-subject-02',
      base_version_no: 1,
      name: 'Mathematics',
      curriculum_version: '2028',
      schema_variant_id: VARIANT,
      effective_from: '2028-01-01',
    });
    expect(db.academic_subject_versions.updateMany).toHaveBeenCalledWith({
      where: {
        id: SUBJECT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        version_no: 1,
      },
      data: {
        status: 'superseded',
        effective_to: new Date('2028-01-01T00:00:00.000Z'),
      },
    });
    expect(db.academic_subject_versions.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        subject_key: subjectRow().subject_key,
        code: 'MATH',
        version_no: 2,
        prior_version_id: SUBJECT,
        curriculum_version: '2028',
      }),
    );
  });

  it('[BP-ACADEMIC-SUBJECT-001 FR-013] archives by status change only and refuses a second archive', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(subjectRow({ status: 'archived' }));
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    const dto = await service.archive(actorInSchool(), SUBJECT, SCHOOL, {
      intent_id: 'intent-archive-1',
      base_version_no: 1,
    });
    expect(dto.status).toBe('archived');
    expect(db.academic_subject_versions.create).not.toHaveBeenCalled();
    db.academic_subject_versions.findFirst.mockResolvedValue(
      subjectRow({ status: 'archived' }),
    );
    db.locale_policy_effect_intents.findUnique.mockResolvedValue(null);
    expect(
      await refusalOf(
        service.archive(actorInSchool(), SUBJECT, SCHOOL, {
          intent_id: 'intent-archive-2',
          base_version_no: 1,
        }),
      ),
    ).toBe('SUBJECT_ARCHIVED');
  });

  it('[BP-ACADEMIC-SUBJECT-001 FR-013] a sibling school reads the same code independently and never sees this school', async () => {
    const db = mockPrisma();
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    await expect(
      service.get(actorInSchool(), SUBJECT, SIBLING_SCHOOL),
    ).rejects.toBeInstanceOf(NotFoundException);
    await service.list(actorInSchool(SIBLING_SCHOOL), SIBLING_SCHOOL);
    expect(db.academic_subject_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SIBLING_SCHOOL,
          status: 'active',
        },
      }),
    );
  });
});
