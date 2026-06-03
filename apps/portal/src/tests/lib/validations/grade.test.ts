import { describe, it, expect } from 'vitest';
import {
  gradeEntrySchema,
  assessmentSchema,
  workflowCommentSchema,
} from '@/lib/validations/grade';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const PAST_DATE = new Date('2024-01-15');

describe('gradeEntrySchema', () => {
  const validEntry = {
    student_id: VALID_UUID,
    assessment_id: VALID_UUID,
    score: 85,
  };

  it('accepts a valid grade entry', () => {
    expect(() => gradeEntrySchema.parse(validEntry)).not.toThrow();
  });

  it('accepts score of 0', () => {
    expect(() => gradeEntrySchema.parse({ ...validEntry, score: 0 })).not.toThrow();
  });

  it('accepts score of 100', () => {
    expect(() => gradeEntrySchema.parse({ ...validEntry, score: 100 })).not.toThrow();
  });

  it('rejects score below 0', () => {
    expect(() => gradeEntrySchema.parse({ ...validEntry, score: -1 })).toThrow();
  });

  it('rejects score above 100', () => {
    expect(() => gradeEntrySchema.parse({ ...validEntry, score: 101 })).toThrow();
  });

  it('accepts optional remarks', () => {
    expect(() =>
      gradeEntrySchema.parse({ ...validEntry, remarks: 'Excellent work!' })
    ).not.toThrow();
  });

  it('accepts empty string for remarks', () => {
    expect(() => gradeEntrySchema.parse({ ...validEntry, remarks: '' })).not.toThrow();
  });

  it('rejects remarks over 500 characters', () => {
    expect(() =>
      gradeEntrySchema.parse({ ...validEntry, remarks: 'a'.repeat(501) })
    ).toThrow();
  });

  it('rejects invalid student_id UUID', () => {
    expect(() =>
      gradeEntrySchema.parse({ ...validEntry, student_id: 'bad-uuid' })
    ).toThrow();
  });
});

describe('assessmentSchema', () => {
  const validAssessment = {
    name: 'Mid-Term Exam',
    course_id: VALID_UUID,
    class_id: VALID_UUID,
    term_id: VALID_UUID,
    assessment_type: 'exam' as const,
    date: PAST_DATE,
    total_marks: 100,
    passing_marks: 40,
  };

  it('accepts a valid assessment', () => {
    expect(() => assessmentSchema.parse(validAssessment)).not.toThrow();
  });

  it('rejects name shorter than 3 characters', () => {
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, name: 'AB' })
    ).toThrow();
  });

  it('rejects invalid assessment_type', () => {
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, assessment_type: 'homework' })
    ).toThrow();
  });

  it('accepts all valid assessment types', () => {
    const types = ['exam', 'test', 'assignment', 'project', 'quiz'] as const;
    types.forEach((type) => {
      expect(() =>
        assessmentSchema.parse({ ...validAssessment, assessment_type: type })
      ).not.toThrow();
    });
  });

  it('rejects total_marks below 1', () => {
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, total_marks: 0 })
    ).toThrow();
  });

  it('rejects total_marks above 1000', () => {
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, total_marks: 1001 })
    ).toThrow();
  });

  it('rejects passing_marks exceeding total_marks', () => {
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, passing_marks: 101, total_marks: 100 })
    ).toThrow();
  });

  it('accepts passing_marks equal to total_marks', () => {
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, passing_marks: 100, total_marks: 100 })
    ).not.toThrow();
  });

  it('rejects date more than 1 year in future', () => {
    const farFuture = new Date(Date.now() + 400 * 24 * 60 * 60 * 1000);
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, date: farFuture })
    ).toThrow();
  });

  it('accepts a date within 1 year in future', () => {
    const nearFuture = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    expect(() =>
      assessmentSchema.parse({ ...validAssessment, date: nearFuture })
    ).not.toThrow();
  });
});

describe('workflowCommentSchema', () => {
  const validComment = {
    comment: 'Grades look correct, approved.',
    action: 'hod_verify' as const,
  };

  it('accepts a valid workflow comment', () => {
    expect(() => workflowCommentSchema.parse(validComment)).not.toThrow();
  });

  it('rejects comment shorter than 5 characters', () => {
    expect(() =>
      workflowCommentSchema.parse({ ...validComment, comment: 'Hi' })
    ).toThrow();
  });

  it('rejects comment over 1000 characters', () => {
    expect(() =>
      workflowCommentSchema.parse({ ...validComment, comment: 'a'.repeat(1001) })
    ).toThrow();
  });

  it('accepts all valid actions', () => {
    const actions = ['submit', 'hod_verify', 'exam_verify', 'release', 'reject'] as const;
    actions.forEach((action) => {
      expect(() =>
        workflowCommentSchema.parse({ ...validComment, action })
      ).not.toThrow();
    });
  });

  it('rejects invalid action', () => {
    expect(() =>
      workflowCommentSchema.parse({ ...validComment, action: 'approve' })
    ).toThrow();
  });
});
