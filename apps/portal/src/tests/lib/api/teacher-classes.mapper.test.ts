import { describe, it, expect } from 'vitest';
import {
  mapTeacherTimetableRows,
  type TeacherTimetableRow,
} from '@/lib/api/teacher-classes.mapper';

/**
 * GET /teacher/classes returns raw `timetable_entries` rows — one per
 * (class_section, subject) — and teacher-portal.ts returned them unmapped,
 * typed as `TeacherClass[]`. My Classes then read `.courses.map(...)`,
 * `.name` and `.studentCount`, none of which is on the wire, so every teacher
 * with at least one timetable entry crashed the route. Only the empty-array
 * early return kept it rendering at all.
 */
describe('mapTeacherTimetableRows', () => {
  const rows: TeacherTimetableRow[] = [
    {
      class_section_id: 'sec-1',
      subject_id: 'sub-math',
      class_sections: { id: 'sec-1', name: 'Form 2 East', grade_levels: { name: 'Form 2' } },
      subjects: { id: 'sub-math', name: 'Mathematics', code: 'MATH' },
    },
    {
      class_section_id: 'sec-1',
      subject_id: 'sub-phy',
      class_sections: { id: 'sec-1', name: 'Form 2 East', grade_levels: { name: 'Form 2' } },
      subjects: { id: 'sub-phy', name: 'Physics', code: 'PHY' },
    },
    {
      class_section_id: 'sec-2',
      subject_id: 'sub-math',
      class_sections: { id: 'sec-2', name: 'Form 3 West', grade_levels: { name: 'Form 3' } },
      subjects: { id: 'sub-math', name: 'Mathematics', code: 'MATH' },
    },
  ];

  it('REGRESSION: produces the keys the page actually reads', () => {
    const [first] = mapTeacherTimetableRows(rows, { 'sec-1': 31, 'sec-2': 28 });
    expect(first.name).toBe('Form 2 East');
    expect(first.studentCount).toBe(31);
    expect(Array.isArray(first.courses)).toBe(true);
    // The exact call that threw: `classData.courses.map(...)`.
    expect(first.courses.map((c) => c.code)).toEqual(['MATH', 'PHY']);
  });

  it('groups one entry per class SECTION, not per timetable row', () => {
    const out = mapTeacherTimetableRows(rows, {});
    expect(out.map((c) => c.id)).toEqual(['sec-1', 'sec-2']);
  });

  it('carries the grade level under both names the page uses', () => {
    const [first] = mapTeacherTimetableRows(rows, {});
    expect(first.gradeLevel).toBe('Form 2');
    // MyClasses filters and renders `program`.
    expect(first.program).toBe('Form 2');
  });

  it('does not repeat a subject taught twice to the same section', () => {
    const dup = [rows[0], { ...rows[0] }];
    expect(mapTeacherTimetableRows(dup, {}) [0].courses).toHaveLength(1);
  });

  it('reports 0 rather than guessing when no count was returned', () => {
    // The count is authoritative and IDOR-gated server-side; inferring one
    // from the row count would state a roster size nobody measured.
    expect(mapTeacherTimetableRows(rows, {})[0].studentCount).toBe(0);
  });

  it('skips a row with no class section instead of crashing', () => {
    const out = mapTeacherTimetableRows(
      [{ subjects: { id: 's', name: 'Orphan' } }, ...rows],
      {},
    );
    expect(out.map((c) => c.id)).toEqual(['sec-1', 'sec-2']);
  });

  it('survives a section with no subject row', () => {
    const out = mapTeacherTimetableRows(
      [{ class_sections: { id: 'sec-9', name: 'Form 1' } }],
      {},
    );
    expect(out).toHaveLength(1);
    expect(out[0].courses).toEqual([]);
  });

  it('is empty for no rows', () => {
    expect(mapTeacherTimetableRows([], {})).toEqual([]);
    expect(mapTeacherTimetableRows(null, {})).toEqual([]);
    expect(mapTeacherTimetableRows(undefined)).toEqual([]);
  });
});
