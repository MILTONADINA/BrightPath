/**
 * Rewrites capability-projection/teacherDeclarations.*.ts from source.
 * Run from the repository root after a teacher screen changes its calls:
 *   node apps/portal/src/tests/portal-navigation/generate-declarations.mjs
 * then review the diff; teacherEntries.declarations.test.ts checks the result.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogueRequirements, publishedOperations, routeCapabilities, screenOperations } from './screen-operations.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const OUT = resolve(ROOT, 'apps/portal/src/components/navigation/capability-projection');

// Per route: the screen module, then the operations that OPEN it (without their
// answer the screen can show nothing). A release build admits the route on
// those; the lines cited are where the screen replaces itself on a failed read.
const groups = [
  ['teaching', 'TEACHING_DECLARATIONS', 'Screens only the teaching entries open.', {
    // TeacherHome.tsx:62 the page is replaced when schedule and classes fail.
    '/teacher/home': ['pages/teacher/TeacherHome.tsx', [
      'StaffByUserController_findByUserId', 'TeacherClassesController_getTeacherClasses', 'TimetableEntriesController_getTeacherSchedule']],
    // MyClasses.tsx:80-82 readError replaces the page.
    '/teacher/my-classes': ['pages/teacher/MyClasses.tsx', ['StaffByUserController_findByUserId', 'TeacherClassesController_getTeacherClasses']],
    // TeacherAttendance.tsx:55 the timetable names the sessions the screen lists.
    '/teacher/attendance': ['pages/teacher/TeacherAttendance.tsx', ['TimetableEntriesController_getTeacherSchedule']],
    // ConfiguredSessionMark: no session can be opened without the policy and the class list.
    '/teacher/attendance/configured': ['pages/attendance/ConfiguredSessionMark.tsx', [
      'AttendanceMarkableClassesController_findMarkableClasses', 'AttendancePolicyController_current']],
    // TeacherAssessments.tsx:70 the assessment list is the screen.
    '/teacher/assessments': ['pages/teacher/TeacherAssessments.tsx', ['AssessmentsReadController_findAll']],
    // GradeEntry.tsx:138-144 readError (timetable, assessments) replaces the page.
    '/teacher/grade-entry': ['pages/teacher/GradeEntry.tsx', [
      'AssessmentsReadController_findAll', 'TimetableEntriesController_getTeacherSchedule']],
    // grades/GradeEntry.tsx:51 the draft cohort is the form; the assessment name never blocks entry.
    '/grades/class-entry': ['pages/grades/GradeEntry.tsx', ['AcademicPublicationGradesController_draftCohort']],
    // Materials.tsx:144-146 readError (staff, materials) replaces the page.
    '/teacher/materials': ['pages/teacher/Materials.tsx', ['TeacherAnalyticsController_getTeacherMaterials', 'TeacherController_getStaffRecord']],
    // TeacherTimetable.tsx:43 the schedule is the screen.
    '/teacher/timetable': ['pages/teacher/TeacherTimetable.tsx', ['TimetableEntriesController_getTeacherSchedule']],
    // TeacherMessages.tsx:22 a failed message read replaces the page.
    '/teacher/messages': ['pages/teacher/TeacherMessages.tsx', ['CommunicationMessagesReadController_getMessages']],
    // TeacherAnalytics.tsx:36,167 every other read is keyed by the classes.
    '/teacher/analytics': ['pages/teacher/TeacherAnalytics.tsx', ['TeacherAnalyticsController_getAnalyticsClasses']],
  }],
  ['shared', 'SHARED_DECLARATIONS', 'Screens a teacher entry shares with other audiences.', {
    // assessment-definition-queries: the school's assignments are the list.
    '/academic/assessment-definitions': ['pages/academic/AssessmentDefinitionsPage.tsx', ['AcademicAssessmentAssignmentsController_school']],
    // AttendanceTracker.tsx:32 the record list is the screen.
    '/attendance/tracker': ['pages/attendance/AttendanceTracker.tsx', ['AttendanceController_findAllRecords']],
    // GradesManager.tsx: several tabs, each admitted on its own (Published grades on BP-GRADE-PUBLISH-001),
    // so no single read opens the screen (J006 keeps its way in).
    '/grades/manager': ['pages/grades/GradesManager.tsx', []],
    // Calendar.tsx:46-47 readError (events, settings) replaces the page.
    '/calendar': ['pages/Calendar.tsx', ['CalendarEventsReadController_getEvents', 'CalendarSettingsController_getSettings']],
    // Dashboard.tsx: a redirect or a fixed message; no read opens it.
    '/dashboard': ['pages/Dashboard.tsx', []],
  }],
  ['records', 'RECORDS_DECLARATIONS', 'The shared communication and learner screens.', {
    '/communication': ['pages/Communication.tsx', ['CommunicationsPagesController_findPage']],
    // Students.tsx:94 statsError replaces the page; the list is the rest of it.
    '/students': ['pages/Students.tsx', ['StudentsController_findAll', 'StudentsController_getStats']],
  }],
  ['settings', 'SETTINGS_DECLARATIONS', 'The shared settings screen.', {
    // The default tab is the plan; its failed read replaces the tab.
    '/settings': ['pages/Settings.tsx', ['BillingPlansController_getActivePlan']],
  }],
  ['detail', 'DETAIL_DECLARATIONS', 'Screens a teaching screen opens; no menu entry names them.', {
    // teacher/GradeEntryDetail.tsx: a failed assessment or roster read replaces the page.
    '/teacher/grade-entry/:assessmentId': ['pages/teacher/GradeEntryDetail.tsx', [
      'AssessmentsReadController_findOne', 'TeacherAssessmentsController_getAssessmentRoster']],
  }],
];

const key = (name) => (/^[A-Za-z_]\w*$/.test(name) ? name : `'${name.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`);
const published = publishedOperations(ROOT);
const requirementOf = catalogueRequirements(ROOT);
const acceptedBy = routeCapabilities(ROOT);

for (const [file, constant, title, screens] of groups) {
  const body = Object.entries(screens).map(([route, [screen, opens]]) => {
    const called = screenOperations(ROOT, `apps/portal/src/${screen}`, published);
    const stray = opens.filter((name) => !called.includes(name));
    if (stray.length > 0) throw new Error(`${route}: ${screen} does not call ${stray.join(', ')}`);
    const rows = called.map((name) => {
      const requirement = requirementOf(name);
      return `      ${key(name)}: ${requirement === null ? 'null' : `'${requirement}'`},`;
    });
    const openers = opens.map((name) => `      '${name}',`).join('\n');
    const list = openers === '' ? '[]' : `[\n${openers}\n    ]`;
    // An opener's route may accept more than its catalogue requirement (any one suffices).
    const others = opens.flatMap((name) => {
      const requirement = requirementOf(name);
      const rest = requirement === null ? [] : (acceptedBy(name) ?? []).filter((c) => c !== requirement);
      return rest.length === 0 ? [] : [`      ${key(name)}: [${rest.map((c) => `'${c}'`).join(', ')}],`];
    });
    const alternatives = others.length === 0 ? '' : `    alternatives: {\n${others.join('\n')}\n    },\n`;
    return `  '${route}': {\n    screen: '${screen}',\n    opens: ${list},\n    operations: {\n${rows.join('\n')}\n    },\n${alternatives}  },`;
  });
  writeFileSync(resolve(OUT, `teacherDeclarations.${file}.ts`), `/** P1-56: ${title}
 * Each name is an operation the screen can call, with the requirement the release
 * catalogue gives it (null: uncatalogued); opens lists the ones the screen cannot
 * show anything without. Checked against source and catalogue by
 * src/tests/portal-navigation/teacherEntries.declarations.test.ts and
 * src/tests/wave-e/opening-operations.test.ts.
 */
import type { EntryDeclarations } from './teacherEntries.types';

export const ${constant}: EntryDeclarations = {
${body.join('\n')}
};
`);
}
