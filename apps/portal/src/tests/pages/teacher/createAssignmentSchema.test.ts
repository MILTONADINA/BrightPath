import { describe, it, expect } from 'vitest';
import { assignmentSchema } from '@/pages/teacher/createAssignmentSchema';

/**
 * Guards the portal form's total_points bounds against the backend DTO
 * (CreateAssignmentDto: @Min(1) @Max(1000)). Without the upper bound, a
 * teacher entering >1000 points passes client validation but the backend
 * rejects it with HTTP 400, surfacing as a generic submit failure.
 */
describe('assignmentSchema total_points bounds', () => {
  const base = {
    title: 'Term portfolio',
    assignment_type: 'project' as const,
    course_id: 'c1',
    class_id: 'cl1',
    term_id: 't1',
    due_date: new Date('2026-07-01'),
  };

  it('accepts total_points within the backend @Max(1000) bound', () => {
    const result = assignmentSchema.safeParse({ ...base, total_points: 1000 });
    expect(result.success).toBe(true);
  });

  it('rejects total_points above 1000 to mirror the backend @Max(1000)', () => {
    const result = assignmentSchema.safeParse({ ...base, total_points: 1500 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) => i.path[0] === 'total_points'),
      ).toBe(true);
    }
  });

  it('rejects total_points below 1 to mirror the backend @Min(1)', () => {
    const result = assignmentSchema.safeParse({ ...base, total_points: 0 });
    expect(result.success).toBe(false);
  });
});
