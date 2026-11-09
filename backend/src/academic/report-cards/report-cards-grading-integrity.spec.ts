import { buildCardData } from './report-cards.helpers';

/*
 * Regression spec for the report-card grading findings (official record):
 * a printed score and its letter must agree, and an ungraded (null) result
 * must not count as 0. Assertions are carried over verbatim from
 * academic-convergence-records.repro.spec.ts.
 */

const student = {
  first_name: 'Jane',
  last_name: 'Doe',
  admission_number: 'ADM-001',
};

const gradeRow = (
  percentage: string | null,
  weight = '1',
  subject = 'Mathematics',
) => ({
  student_id: 'student-1',
  subject_id: 'math',
  marks_obtained: percentage,
  percentage,
  letter_grade: null,
  remarks: null,
  subjects: { name: subject },
  assessments: { weight },
});

const letterGrade = (p: number) => (p >= 80 ? 'A' : 'B');

describe('report card grade integrity (official record)', () => {
  it('printed score and letter grade agree at a band boundary (INV-TRUTH-018)', () => {
    // Exact 79.996 prints as 80.00 but was graded from 79.996, so the letter
    // on the card does not match the score printed beside it.
    const data = buildCardData(
      student,
      null,
      [gradeRow('79.996')],
      [],
      letterGrade,
    );
    expect(data.grades[0].score).toBe(80);
    expect(data.grades[0].grade).toBe(letterGrade(data.grades[0].score!));
  });

  it('an unknown (null) percentage is not counted as 0 with full weight (INV-TRUTH-034)', () => {
    // (null -> 0) + 80, equal weights, is averaged to 40 and printed as the
    // subject score. The unknown result must not manufacture a numeric 0.
    const data = buildCardData(
      student,
      null,
      [gradeRow(null), gradeRow('80')],
      [],
      () => 'D',
    );
    expect(data.grades[0].score).not.toBe(40);
  });

  it('positive control: graded results are still averaged by weight', () => {
    const data = buildCardData(
      student,
      null,
      [gradeRow('80'), gradeRow('60')],
      [],
      () => 'D',
    );
    expect(data.grades[0].score).toBe(70);
  });

  it('positive control: a subject with no graded result prints Not graded and is left out of the overall', () => {
    const english = {
      ...gradeRow('80'),
      subject_id: 'eng',
      subjects: { name: 'English' },
    };
    const data = buildCardData(
      student,
      null,
      [gradeRow(null), english],
      [],
      letterGrade,
    );
    const math = data.grades.find((g) => g.subject === 'Mathematics');
    expect(math?.score).toBeNull();
    expect(math?.grade).toBe('N/A');
    expect(data.overallGrade).toBe('A');
  });
});
