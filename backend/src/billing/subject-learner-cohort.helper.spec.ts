import { learnerCohort } from './subject-learner-cohort.helper';

const db = (
  grade: string | null,
  programme: string | null,
  published: object[],
) =>
  ({
    student_enrollments: {
      findFirst: () =>
        Promise.resolve(grade ? { grade_level_id: grade } : null),
    },
    student_program_enrollments: {
      findFirst: () =>
        Promise.resolve(programme ? { program_id: programme } : null),
    },
    subject_catalogue_versions: {
      findMany: () => Promise.resolve(published),
    },
    tenants: { findUnique: () => Promise.resolve({ timezone: 'UTC' }) },
  }) as unknown as Parameters<typeof learnerCohort>[0];

const row = {
  id: 'v1',
  subject_code: 'MATH',
  is_core: true,
  version_no: 1,
  grade_level_id: 'g1',
};

describe('STRUCT-SUBJ-009 the cohort of a learner', () => {
  it('is the current class grade and programme', async () => {
    await expect(
      learnerCohort(db('g1', 'p1', [row]), 't', 'o', 's'),
    ).resolves.toEqual({ gradeLevelId: 'g1', programId: 'p1' });
  });

  it('refuses an unknown cohort once the school has published for a cohort', async () => {
    await expect(
      learnerCohort(db(null, null, [row]), 't', 'o', 's'),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_COHORT_UNKNOWN' },
    });
  });

  it('stays as before for a school with no cohort record', async () => {
    await expect(
      learnerCohort(
        db(null, null, [{ ...row, grade_level_id: null }]),
        't',
        'o',
        's',
      ),
    ).resolves.toEqual({ gradeLevelId: null, programId: null });
  });
});
