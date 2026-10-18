import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Round-12: each caller whose mutation onError already toasts must pass
 * `errorReported` to ConfirmationDialog, otherwise a failed confirm toasts twice.
 */
const CALLERS = [
  'components/attendance/AttendanceSessionsTab.tsx',
  'components/settings/PrincipalTransferSection.tsx',
  'components/grades/AssessmentsTab.tsx',
  'components/calendar/EventsList.tsx',
  'components/academic/SubjectsTab.tsx',
  'components/academic/CoursesTab.tsx',
  'components/academic/ProgramsTab.tsx',
  'components/academic/AcademicYearsTab.tsx',
  'components/academic/TermsTab.tsx',
  'components/staff/StaffDirectoryTab.tsx',
  'components/staff/TeacherAssignmentsTab.tsx',
  'components/timetable/ManageSlotsTab.tsx',
  'pages/admin/AssetManagement.tsx',
];

const srcRoot = resolve(__dirname, '../../../');

describe('ConfirmationDialog errorReported wiring', () => {
  it.each(CALLERS)('%s passes errorReported to every ConfirmationDialog', (file) => {
    const source = readFileSync(resolve(srcRoot, file), 'utf8');
    const blocks = source.match(/<ConfirmationDialog\b[\s\S]*?\/>/g) ?? [];
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      expect(block).toMatch(/\n\s*errorReported\s*\n/);
    }
  });
});
