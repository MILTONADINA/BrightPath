import {
  assertSchoolInstitutionModel,
  isSchoolInstitutionLevel,
} from './academic-institution-model.helper';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024 tertiary and TVET models are never coerced into a school class membership', () => {
  it.each(['tvet', 'tertiary', 'university', 'postgraduate'])(
    'BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: %s is refused as UNAVAILABLE for a class membership and nothing is written',
    async (type) => {
      expect(isSchoolInstitutionLevel(type)).toBe(false);
      const prisma = prismaDouble({
        tenants: { findUnique: jest.fn().mockResolvedValue({ type }) },
      });
      await expect(
        assertSchoolInstitutionModel(prisma, TENANT, 'CLASS_MEMBERSHIP_CREATE'),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
          details: expect.objectContaining({
            outcome: 'UNAVAILABLE',
            operation: 'CLASS_MEMBERSHIP_CREATE',
            institution_level: type,
          }),
        }),
      });
      const create = jest.fn();
      const blocked = prismaDouble({
        tenants: { findUnique: jest.fn().mockResolvedValue({ type }) },
        academic_cohort_versions: { create },
      });
      await expect(
        new AcademicCohortVersionService(blocked).publish(
          ACTOR,
          TENANT,
          SCHOOL_SCOPE,
          {
            intent_id: INTENT,
            calendar_version_id: 'p',
            name: 'Year 1',
            level_code: 'Y1',
            capacity: 100,
          },
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
        }),
      });
      expect(create).not.toHaveBeenCalled();
    },
  );

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: an unknown institution yields an explicit unavailable outcome while a school type passes', async () => {
    const unknown = prismaDouble({
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertSchoolInstitutionModel(unknown, TENANT, 'CLASS_MEMBERSHIP_CREATE'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: expect.objectContaining({
          outcome: 'UNAVAILABLE',
          institution_level: null,
        }),
      }),
    });
    await expect(
      assertSchoolInstitutionModel(
        prismaDouble(),
        TENANT,
        'CLASS_MEMBERSHIP_CREATE',
      ),
    ).resolves.not.toThrow();
  });
});
