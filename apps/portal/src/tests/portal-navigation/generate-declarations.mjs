/**
 * Rewrites capability-projection/teacherDeclarations.*.ts from source.
 * Run from the repository root after a teacher screen changes its calls:
 *   node apps/portal/src/tests/portal-navigation/generate-declarations.mjs
 * then review the diff; teacherEntries.declarations.test.ts checks the result.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogueRequirements, publishedOperations, screenOperations } from './screen-operations.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const OUT = resolve(ROOT, 'apps/portal/src/components/navigation/capability-projection');

const groups = [
  ['teaching', 'TEACHING_DECLARATIONS', 'Screens only the teaching entries open.', {
    '/teacher/home': 'pages/teacher/TeacherHome.tsx',
    '/teacher/my-classes': 'pages/teacher/MyClasses.tsx',
    '/teacher/attendance': 'pages/teacher/TeacherAttendance.tsx',
    '/teacher/attendance/configured': 'pages/attendance/ConfiguredSessionMark.tsx',
    '/teacher/assessments': 'pages/teacher/TeacherAssessments.tsx',
    '/teacher/grade-entry': 'pages/teacher/GradeEntry.tsx',
    '/grades/class-entry': 'pages/grades/GradeEntry.tsx',
    '/teacher/materials': 'pages/teacher/Materials.tsx',
    '/teacher/timetable': 'pages/teacher/TeacherTimetable.tsx',
    '/teacher/messages': 'pages/teacher/TeacherMessages.tsx',
    '/teacher/analytics': 'pages/teacher/TeacherAnalytics.tsx',
  }],
  ['shared', 'SHARED_DECLARATIONS', 'Screens a teacher entry shares with other audiences.', {
    '/academic/assessment-definitions': 'pages/academic/AssessmentDefinitionsPage.tsx',
    '/attendance/tracker': 'pages/attendance/AttendanceTracker.tsx',
    '/grades/manager': 'pages/grades/GradesManager.tsx',
    '/calendar': 'pages/Calendar.tsx',
    '/dashboard': 'pages/Dashboard.tsx',
  }],
  ['records', 'RECORDS_DECLARATIONS', 'The shared communication and learner screens.', {
    '/communication': 'pages/Communication.tsx',
    '/students': 'pages/Students.tsx',
  }],
  ['settings', 'SETTINGS_DECLARATIONS', 'The shared settings screen.', {
    '/settings': 'pages/Settings.tsx',
  }],
];

const key = (name) => (/^[A-Za-z_]\w*$/.test(name) ? name : `'${name.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`);
const published = publishedOperations(ROOT);
const requirementOf = catalogueRequirements(ROOT);

for (const [file, constant, title, screens] of groups) {
  const body = Object.entries(screens).map(([route, screen]) => {
    const rows = screenOperations(ROOT, `apps/portal/src/${screen}`, published).map((name) => {
      const requirement = requirementOf(name);
      return `      ${key(name)}: ${requirement === null ? 'null' : `'${requirement}'`},`;
    });
    return `  '${route}': {\n    screen: '${screen}',\n    operations: {\n${rows.join('\n')}\n    },\n  },`;
  });
  writeFileSync(resolve(OUT, `teacherDeclarations.${file}.ts`), `/** P1-56: ${title}
 * Each name is an operation the screen can call, with the requirement the release
 * catalogue gives it (null: uncatalogued). Checked against source and catalogue by
 * src/tests/portal-navigation/teacherEntries.declarations.test.ts.
 */
import type { EntryDeclarations } from './teacherEntries.types';

export const ${constant}: EntryDeclarations = {
${body.join('\n')}
};
`);
}
