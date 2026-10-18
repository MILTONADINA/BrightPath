import { describe, expect, it } from 'vitest';
import {
  mapAssessmentGradeExportRows,
  mapGradeExportRows,
  mapStudentGradeExportRows,
} from '@/lib/exportUtils/grade-export-adapter';

const assessment = {
  id: 'assessment-1',
  tenant_id: 'tenant-1',
  name: 'Midterm',
  type: 'exam' as const,
  weight: 40,
  max_marks: 100,
  status: 'released' as const,
  created_at: '2026-08-01T00:00:00Z',
  updated_at: '2026-08-01T00:00:00Z',
  date: '2026-08-12',
  subjects: { name: 'Mathematics', code: 'MATH' },
  classes: { name: 'Form 2A' },
  terms: { name: 'Term 2' },
};

const assessmentGrade = {
  id: 'grade-1', tenant_id: 'tenant-1', student_id: 'student-1', subject_id: 'subject-1',
  assessment_id: 'assessment-1', class_id: 'class-1', term_id: 'term-1',
  marks_obtained: '84.50', max_marks: '100.00', percentage: '84.50', letter_grade: 'A',
  remarks: 'Strong work', entered_by: 'teacher-1', entered_at: '2026-08-13T09:00:00Z',
  created_at: '2026-08-13T09:00:00Z', updated_at: '2026-08-13T09:00:00Z',
  students: { id: 'student-1', first_name: 'Amina', last_name: 'Diallo', admission_number: 'ADM-001' },
};

describe('canonical grade export adapters', () => {
  it('maps assessment-grade rows from live backend field names', () => {
    expect(mapAssessmentGradeExportRows([assessmentGrade], assessment)).toEqual([{
      'No.': 1, 'Admission Number': 'ADM-001', 'Student Name': 'Amina Diallo',
      Score: 84.5, 'Total Marks': 100, Percentage: '84.50', Grade: 'A', Remarks: 'Strong work',
    }]);
  });

  it('maps a student report from top-level subjects and canonical assessment keys', () => {
    const row = {
      id: 'grade-1', subject_id: 'subject-1', marks_obtained: '18', max_marks: '20',
      percentage: '90', letter_grade: 'A', remarks: null,
      subjects: { id: 'subject-1', name: 'Science', code: 'SCI' },
      assessments: { name: 'Practical', type: 'practical', max_marks: 20, date: '2026-08-15', terms: { name: 'Term 2' } },
    };
    expect(mapStudentGradeExportRows([row])).toEqual([{
      Course: 'Science', 'Course Code': 'SCI', Assessment: 'Practical', Type: 'practical',
      Score: 18, 'Total Marks': 20, Percentage: '90.00', Grade: 'A', Remarks: '',
      Term: 'Term 2', Date: '2026-08-15',
    }]);
  });

  it('maps a general grade row without invented score/grade/profile fields', () => {
    expect(mapGradeExportRows([{ ...assessmentGrade, assessments: assessment }])).toEqual([
      expect.objectContaining({ 'Student Name': 'Amina Diallo', Score: 84.5, Grade: 'A', Assessment: 'Midterm', 'Assessment Type': 'exam' }),
    ]);
  });

  it.each([
    { row: { ...assessmentGrade, marks_obtained: 'not-a-number' } },
    { row: { ...assessmentGrade, max_marks: 0 } },
    { row: { ...assessmentGrade, students: undefined } },
  ])('rejects malformed assessment-grade rows instead of exporting plausible blanks', ({ row }) => {
    expect(() => mapAssessmentGradeExportRows([row], assessment)).toThrow(/grade export row/i);
  });

  it('rejects a student row whose canonical subject relation is absent', () => {
    expect(() => mapStudentGradeExportRows([{
      marks_obtained: 10, max_marks: 20,
      assessments: { name: 'Quiz', type: 'quiz', max_marks: 20 },
    }])).toThrow(/grade export row/i);
  });
});
