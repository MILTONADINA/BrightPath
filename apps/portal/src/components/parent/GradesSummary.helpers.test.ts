import { describe, it, expect } from 'vitest';
import { computeSubjectPerformance } from './GradesSummary.helpers';
import type { GradeScaleItem } from '@/lib/api/grades';

const grade = (
  id: string,
  subject: string,
  marks: number,
  maxMarks: number | null,
) => ({
  id,
  marks_obtained: marks,
  letter_grade: null,
  remarks: null,
  assessments: maxMarks === null
    ? null
    : { id: `a-${id}`, name: `Test ${id}`, type: 'exam', max_marks: maxMarks, due_date: null, is_published: true },
  subjects: { name: subject, code: subject.slice(0, 3).toUpperCase() },
});

const bands: GradeScaleItem[] = [
  { grade: 'A', min_score: 70, max_score: 100, points: 4, description: 'Excellent' },
  { grade: 'B', min_score: 50, max_score: 69.99, points: 3, description: 'Good' },
];

describe('computeSubjectPerformance', () => {
  it('returns an empty list when there are no grades', () => {
    expect(computeSubjectPerformance(undefined)).toEqual([]);
    expect(computeSubjectPerformance([])).toEqual([]);
  });

  it('averages each subject as total marks over total possible marks, to one decimal', () => {
    const [math] = computeSubjectPerformance([
      grade('g1', 'Mathematics', 40, 50),
      grade('g2', 'Mathematics', 30, 50),
    ]);
    expect(math.subjectName).toBe('Mathematics');
    expect(math.assessments).toHaveLength(2);
    expect(math.average).toBe(70);
    expect(math.grade).toBeNull();
  });

  it('letters a subject average from the school bands and defaults a missing max to 100', () => {
    const [science, english] = computeSubjectPerformance(
      [grade('g3', 'Science', 80, 100), grade('g4', 'English', 30, null)],
      bands,
    );
    expect(science.grade).toBe('A');
    expect(english.average).toBe(30);
  });

  it('labels a grade with no subject as Unknown Subject', () => {
    const [orphan] = computeSubjectPerformance([
      { ...grade('g5', 'Art', 10, 20), subjects: null },
    ]);
    expect(orphan).toMatchObject({ subjectName: 'Unknown Subject', subjectCode: 'UNK', average: 50 });
  });
});
