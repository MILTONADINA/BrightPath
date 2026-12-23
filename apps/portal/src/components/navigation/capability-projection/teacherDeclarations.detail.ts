/** P1-56: Screens a teaching screen opens; no menu entry names them.
 * Each name is an operation the screen can call, with the requirement the release
 * catalogue gives it (null: uncatalogued); opens lists the ones the screen cannot
 * show anything without. Checked against source and catalogue by
 * src/tests/portal-navigation/teacherEntries.declarations.test.ts and
 * src/tests/wave-e/opening-operations.test.ts.
 */
import type { EntryDeclarations } from './teacherEntries.types';

export const DETAIL_DECLARATIONS: EntryDeclarations = {
  '/teacher/grade-entry/:assessmentId': {
    screen: 'pages/teacher/GradeEntryDetail.tsx',
    opens: [
      'AssessmentsReadController_findOne',
      'TeacherAssessmentsController_getAssessmentRoster',
    ],
    operations: {
      AssessmentsReadController_findOne: null,
      ClassesController_findOne: null,
      SubjectsController_findOne: null,
      TeacherAssessmentsController_getAssessmentRoster: null,
      TeacherAssessmentsController_saveGrades: null,
    },
  },
};
