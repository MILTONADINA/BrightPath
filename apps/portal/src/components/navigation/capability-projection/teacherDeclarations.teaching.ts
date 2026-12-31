/** P1-56: Screens only the teaching entries open.
 * Each name is an operation the screen can call, with the requirement the release
 * catalogue gives it (null: uncatalogued); opens lists the ones the screen cannot
 * show anything without. Checked against source and catalogue by
 * src/tests/portal-navigation/teacherEntries.declarations.test.ts and
 * src/tests/wave-e/opening-operations.test.ts.
 */
import type { EntryDeclarations } from './teacherEntries.types';

export const TEACHING_DECLARATIONS: EntryDeclarations = {
  '/teacher/home': {
    screen: 'pages/teacher/TeacherHome.tsx',
    opens: [
      'StaffByUserController_findByUserId',
      'TeacherClassesController_getTeacherClasses',
      'TimetableEntriesController_getTeacherSchedule',
    ],
    operations: {
      AssessmentsReadController_findAll: null,
      AttendanceStatsController_getTeacherStats: null,
      GradesTeacherStatsController_getAssessmentStats: null,
      GradesTeacherStatsController_getClassPerformance: null,
      OrganizationDetailController_getDetailedConfig: null,
      StaffByUserController_findByUserId: null,
      TeacherActivityController_getActivityFeed: null,
      TeacherClassCountsController_getStudentCountForClasses: null,
      TeacherClassesController_getTeacherClasses: null,
      TimetableEntriesController_getTeacherSchedule: null,
    },
  },
  '/teacher/my-classes': {
    screen: 'pages/teacher/MyClasses.tsx',
    opens: [
      'StaffByUserController_findByUserId',
      'TeacherClassesController_getTeacherClasses',
    ],
    operations: {
      StaffByUserController_findByUserId: null,
      TeacherClassCountsController_getStudentCountForClasses: null,
      TeacherClassesController_getClassRoster: null,
      TeacherClassesController_getTeacherClasses: null,
    },
  },
  '/teacher/attendance': {
    screen: 'pages/teacher/TeacherAttendance.tsx',
    opens: [
      'TimetableEntriesController_getTeacherSchedule',
    ],
    operations: {
      AttendanceController_findAllRecords: null,
      AttendanceController_removeRecord: null,
      AttendanceController_updateRecord: null,
      AttendanceWriteController_bulkUpsertEntries: null,
      AttendanceWriteController_createRecord: null,
      AuthController_checkPermission: null,
      OrganizationDetailController_getDetailedConfig: null,
      SecurityEventsController_logEvent: null,
      TimetableEntriesController_getTeacherSchedule: null,
    },
  },
  '/teacher/attendance/configured': {
    screen: 'pages/attendance/ConfiguredSessionMark.tsx',
    opens: [
      'AttendanceMarkableClassesController_findMarkableClasses',
      'AttendancePolicyController_current',
    ],
    operations: {
      AttendanceCommitReadController_committed: 'BP-ATTENDANCE-CORRECT-001',
      AttendanceConfiguredCommitController_commit: 'BP-ATTENDANCE-COMMIT-001',
      AttendanceConfiguredSessionController_get: 'BP-ATTENDANCE-PROJECTION-001',
      AttendanceConfiguredSessionController_open: 'BP-ATTENDANCE-SESSION-001',
      AttendanceConfiguredSessionController_roster: 'BP-ATTENDANCE-PROJECTION-001',
      AttendanceCorrectionController_correct: 'BP-ATTENDANCE-CORRECT-001',
      // FR-047 catalogued this read (pull request 1008), so the screen's opener has a requirement.
      AttendanceMarkableClassesController_findMarkableClasses: 'BP-ATTENDANCE-COMMIT-001',
      AttendancePolicyController_current: 'BP-ATTENDANCE-POLICY-001',
      ClassesController_findAll: null,
      OrganizationDetailController_getDetailedConfig: null,
      UxJourneysCapabilitiesController_project: null,
    },
    alternatives: {
      AttendancePolicyController_current: ['BP-ATTENDANCE-PROJECTION-001'],
    },
  },
  '/teacher/assessments': {
    screen: 'pages/teacher/TeacherAssessments.tsx',
    opens: [
      'AssessmentsReadController_findAll',
    ],
    operations: {
      AssessmentsController_create: null,
      AssessmentsController_remove: null,
      AssessmentsReadController_findAll: null,
      AuthController_checkPermission: null,
      OrganizationDetailController_getDetailedConfig: null,
      SecurityEventsController_logEvent: null,
      TeacherClassesController_getTeacherClasses: null,
      TeacherController_getCurrentTerm: null,
      TeacherController_getStaffRecord: null,
    },
  },
  '/teacher/grade-entry': {
    screen: 'pages/teacher/GradeEntry.tsx',
    opens: [
      'AssessmentsReadController_findAll',
      'TimetableEntriesController_getTeacherSchedule',
    ],
    operations: {
      AssessmentsReadController_findAll: null,
      GradesAssessmentReadsController_gradeCountsByAssessment: null,
      TeacherClassesController_getClassStudentCount: null,
      TeacherController_getCurrentTerm: null,
      TimetableEntriesController_getTeacherSchedule: null,
    },
  },
  '/grades/class-entry': {
    screen: 'pages/grades/GradeEntry.tsx',
    opens: [
      'AcademicPublicationGradesController_draftCohort',
    ],
    operations: {
      // Dev's assigned-assessment picker (pull request 1049): both reads are uncatalogued.
      AcademicAssessmentAssignmentsController_mine: null,
      AcademicAssessmentReadController_list: null,
      AcademicPublicationBulkController_confirm: null,
      AcademicPublicationBulkController_preview: null,
      AcademicPublicationGradesController_draftCohort: 'BP-GRADE-DRAFT-001',
      AcademicPublicationGradesController_saveDraft: 'BP-GRADE-DRAFT-001',
      AcademicPublicationGradesController_submit: 'BP-GRADE-SUBMIT-001',
      AssessmentsReadController_findOne: null,
    },
  },
  '/teacher/materials': {
    screen: 'pages/teacher/Materials.tsx',
    opens: [
      'TeacherAnalyticsController_getTeacherMaterials',
      'TeacherController_getStaffRecord',
    ],
    operations: {
      AuthController_checkPermission: null,
      CourseMaterialsWriteController_create: null,
      LmsMaterialsController_deleteMaterial: null,
      LmsMaterialsWriteController_getDownloadUrl: null,
      TeacherAnalyticsController_getTeacherMaterials: null,
      TeacherClassesController_getTeacherClasses: null,
      TeacherController_getStaffRecord: null,
    },
  },
  '/teacher/timetable': {
    screen: 'pages/teacher/TeacherTimetable.tsx',
    opens: [
      'TimetableEntriesController_getTeacherSchedule',
    ],
    operations: {
      OrganizationDetailController_getDetailedConfig: null,
      TimetableEntriesController_getTeacherSchedule: null,
    },
  },
  '/teacher/messages': {
    screen: 'pages/teacher/TeacherMessages.tsx',
    opens: [
      'CommunicationMessagesReadController_getMessages',
    ],
    operations: {
      AiController_getSettings: null,
      AiController_suggestMessage: null,
      AuthController_checkPermission: null,
      CommunicationController_deleteMessage: null,
      CommunicationController_sendMessage: null,
      CommunicationMessagesReadController_getMessages: null,
      EntitlementsQuotaController_checkQuota: null,
      EntitlementsQuotaController_getCurrentUsage: null,
      EntitlementsQuotaController_incrementUsage: null,
      FinanceGatewaySettingsController_getMpesa: null,
      NotificationsSentController_listSent: null,
      SecurityEventsController_logEvent: null,
      SettingsIntegrationsController_findSmsSettings: null,
      SettingsIntegrationsController_findWhatsappSettings: null,
      SmsController_sendBulkSms: null,
      SmsController_sendSms: null,
      TeacherAnalyticsController_getAllParents: null,
      TeacherClassesController_getClassParents: null,
      TeacherClassesController_getMyClasses: null,
      'UNPUBLISHED GET /integrations/provider/airtel': null,
      'UNPUBLISHED GET /integrations/provider/mtn': null,
    },
  },
  '/teacher/analytics': {
    screen: 'pages/teacher/TeacherAnalytics.tsx',
    opens: [
      'TeacherAnalyticsController_getAnalyticsClasses',
    ],
    operations: {
      AssessmentsReadController_findAll: null,
      GradesAssessmentReadsController_gradesByAssessments: null,
      StaffByUserController_findByUserId: null,
      TeacherAnalyticsController_getAnalyticsClasses: null,
      TeacherClassesController_getClassEnrollments: null,
      TeacherStatsController_getAssignmentStats: null,
    },
  },
};
