import { describe, it, expect } from 'vitest';
import { gradeEntryPath, gradeEntryUnavailableReason } from './assessmentView';
import type { Assessment } from '@/lib/api/grades';

function assessment(overrides: Partial<Assessment>): Assessment {
  return {
    id: 'as-1',
    tenant_id: 't-1',
    name: 'Term 1 CAT',
    type: 'cat',
    weight: 20,
    max_marks: 50,
    status: 'published',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  } as Assessment;
}

describe('gradeEntryPath', () => {
  it('builds the grade-entry route with the class and subject encoded in the query', () => {
    const path = gradeEntryPath(assessment({ class_section_id: 'cls 1', subject_id: 'sub/2' }));
    expect(path).toBe('/teacher/grade-entry/as-1?class=cls%201&subject=sub%2F2');
    expect(gradeEntryUnavailableReason(assessment({ class_section_id: 'cls 1', subject_id: 'sub/2' }))).toBeNull();
  });

  it('returns no route and names the missing assignment when class or subject is absent', () => {
    const noSubject = assessment({ class_section_id: 'cls-1' });
    expect(gradeEntryPath(noSubject)).toBeNull();
    expect(gradeEntryUnavailableReason(noSubject)).toBe(
      'Grade entry unavailable: this assessment has no subject assignment.',
    );
    expect(gradeEntryUnavailableReason(assessment({}))).toBe(
      'Grade entry unavailable: this assessment has no class or subject assignment.',
    );
  });
});
