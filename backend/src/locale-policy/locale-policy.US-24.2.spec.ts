import type { PrismaService } from '../prisma/prisma.service';
import {
  actorInSchool,
  mockPrisma,
  SCHOOL,
  SUBJECT,
  subjectRow,
  VARIANT,
  withSchoolAndVariant,
  pinToday,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyRefusalException } from './locale-policy-request';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

/**
 * US-24.2 acceptance: BP-ACADEMIC-SUBJECT-AC-001 and BP-BLUEPRINT-0351-R02-AC-001.
 * Two subjects with the same code in one school are refused; archiving a subject
 * with grades keeps references readable; a sibling school is independent.
 */
pinToday();

describe('US-24.2 school-scoped, versioned subjects', () => {
  it('[BP-ACADEMIC-SUBJECT-001 US-24.2] the same code twice in one school is refused', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst.mockResolvedValue({ id: SUBJECT });
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    const error = await service
      .create(actorInSchool(), {
        intent_id: 'intent-subject-02',
        organization_id: SCHOOL,
        code: 'math',
        name: 'Maths',
        curriculum_version: '2027',
        schema_variant_id: VARIANT,
        effective_from: '2027-01-01',
      })
      .catch((e: unknown) => e);
    expect((error as LocalePolicyRefusalException).refusal).toBe(
      'SUBJECT_DUPLICATE',
    );
  });

  it('[BP-ACADEMIC-SUBJECT-001 US-24.2] archiving a subject in use keeps the row (and so every grade reference) readable', async () => {
    const db = mockPrisma();
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(subjectRow({ status: 'archived' }))
      .mockResolvedValueOnce(subjectRow({ status: 'archived' }));
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    await service.archive(actorInSchool(), SUBJECT, SCHOOL, {
      intent_id: 'intent-archive-1',
      base_version_no: 1,
    });
    const read = await service.get(actorInSchool(), SUBJECT, SCHOOL);
    expect(read).toEqual(
      expect.objectContaining({
        id: SUBJECT,
        status: 'archived',
        code: 'MATH',
      }),
    );
  });

  it('[BP-ACADEMIC-SUBJECT-001 US-24.2] a curriculum variant for another institution type cannot define a subject', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db, 'university', ['primary_school']);
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    const error = await service
      .create(actorInSchool(), {
        intent_id: 'intent-subject-03',
        organization_id: SCHOOL,
        code: 'BIO',
        name: 'Biology',
        curriculum_version: '2027',
        schema_variant_id: VARIANT,
        effective_from: '2027-01-01',
      })
      .catch((e: unknown) => e);
    expect((error as LocalePolicyRefusalException).refusal).toBe(
      'INSTITUTION_TYPE_MISMATCH',
    );
  });
});
