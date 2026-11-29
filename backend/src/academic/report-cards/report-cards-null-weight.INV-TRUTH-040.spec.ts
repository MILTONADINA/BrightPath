import { buildCardData } from './report-cards.helpers';
import { AssessmentWeightsIncompleteException } from '../../grades/grades-average.helper';

// INV-VERIFY-013 sweep of grades-3: a report card subject whose assessments
// are partly weighted and partly not must not silently weigh the unweighted
// ones as 1 (INV-TRUTH-040). All-null weighs equally; fully weighted is as before.
const student = {
  first_name: 'Jane',
  last_name: 'Doe',
  admission_number: 'ADM-1',
};
const term = {
  name: 'Term 1',
  start_date: null,
  end_date: null,
  academic_years: { name: '2026' },
};

const grade = (
  percentage: string,
  weight: string | null,
  assessment: { id: string; name: string },
  subject = 'maths',
) => ({
  student_id: 's1',
  subject_id: subject,
  marks_obtained: percentage,
  percentage,
  letter_grade: null,
  remarks: null,
  subjects: { name: subject },
  assessments: { weight, ...assessment },
});

const letter = () => 'B';
const Q1 = { id: 'a-1', name: 'Quiz 1' };
const Q2 = { id: 'a-2', name: 'Quiz 2' };

describe('report card weights (grades-3 sweep)', () => {
  it('refuses a subject with a weighted and an unweighted assessment, naming the unweighted one', () => {
    const build = () =>
      buildCardData(
        student,
        term,
        [grade('50', '70', Q1), grade('100', null, Q2)],
        [],
        letter,
      );
    expect(build).toThrow(AssessmentWeightsIncompleteException);
    try {
      build();
    } catch (error) {
      expect(
        (error as AssessmentWeightsIncompleteException).getResponse(),
      ).toMatchObject({
        code: 'GRADE.ASSESSMENT.WEIGHTS_INCOMPLETE',
        assessments_without_weight: [{ assessment_id: 'a-2', name: 'Quiz 2' }],
      });
    }
  });

  it('all-null weights weigh equally (50 and 100 average 75)', () => {
    const data = buildCardData(
      student,
      term,
      [grade('50', null, Q1), grade('100', null, Q2)],
      [],
      letter,
    );
    expect(data.grades[0].score).toBe(75);
  });

  it('fully weighted subjects keep their weighted average', () => {
    const data = buildCardData(
      student,
      term,
      [grade('50', '70', Q1), grade('100', '30', Q2)],
      [],
      letter,
    );
    expect(data.grades[0].score).toBe(65);
  });

  it('an ungraded (null percentage) row does not make the subject mixed', () => {
    const ungraded = { ...grade('0', null, Q2), percentage: null };
    const data = buildCardData(
      student,
      term,
      [grade('50', '70', Q1), ungraded],
      [],
      letter,
    );
    expect(data.grades[0].score).toBe(50);
  });
});
