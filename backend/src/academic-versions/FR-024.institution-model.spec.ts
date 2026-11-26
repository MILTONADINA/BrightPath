import {
  SCHOOL_INSTITUTION_LEVELS,
  assertSchoolInstitutionModel,
  isSchoolInstitutionLevel,
} from './academic-institution-model.helper';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

/**
 * FR-024 (BP-INSTITUTION-MODEL-SEMANTICS-001) and US-31.5: a programme, module,
 * credit or competency institution is never coerced into a school class; an
 * unsupported or unknown type gets an explicit UNAVAILABLE outcome.
 */
describe('FR-024 institution model semantics', () => {
  it.each(SCHOOL_INSTITUTION_LEVELS)('%s is a school institution', (level) => {
    expect(isSchoolInstitutionLevel(level)).toBe(true);
  });

  it.each([
    'tvet',
    'tertiary',
    'university',
    'postgraduate',
    'k12',
    'standalone',
    'group',
    'school',
    '',
  ])('%p is not coerced into the school model', (level) => {
    expect(isSchoolInstitutionLevel(level)).toBe(false);
  });

  it('an unknown institution fails closed with an explicit unavailable outcome', async () => {
    const prisma = prismaDouble({
      schools: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertSchoolInstitutionModel(
        prisma,
        TENANT,
        SCHOOL,
        'CLASS_MEMBERSHIP_CREATE',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
        details: {
          outcome: 'UNAVAILABLE',
          operation: 'CLASS_MEMBERSHIP_CREATE',
          institution_level: null,
        },
      }),
    });
  });

  it('a university cannot publish a school class/cohort and nothing is written', async () => {
    const prisma = prismaDouble({
      schools: {
        findFirst: jest.fn().mockResolvedValue({ level: 'university' }),
      },
    });
    await expect(
      new AcademicCohortVersionService(prisma).publish(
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
    expect(
      (prisma as any).academic_cohort_versions.create,
    ).not.toHaveBeenCalled();
  });
});
