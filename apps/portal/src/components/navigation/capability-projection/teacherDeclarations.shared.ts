/** P1-56: Screens a teacher entry shares with other audiences.
 * Each name is an operation the screen can call, with the requirement the release
 * catalogue gives it (null: uncatalogued); opens lists the ones the screen cannot
 * show anything without. Checked against source and catalogue by
 * src/tests/portal-navigation/teacherEntries.declarations.test.ts and
 * src/tests/wave-e/opening-operations.test.ts.
 */
import type { EntryDeclarations } from './teacherEntries.types';

export const SHARED_DECLARATIONS: EntryDeclarations = {
  '/academic/assessment-definitions': {
    screen: 'pages/academic/AssessmentDefinitionsPage.tsx',
    opens: [
      'AcademicAssessmentAssignmentsController_school',
    ],
    operations: {
      AcademicAssessmentAssignmentsController_holders: null,
      AcademicAssessmentAssignmentsController_mine: null,
      AcademicAssessmentAssignmentsController_school: null,
      AcademicAssessmentPolicyController_listPolicies: null,
      AcademicAssessmentReadController_list: null,
      AcademicAssessmentReadController_versions: null,
      AcademicStructureController_change: 'BP-ASSESSMENT-DEFINE-001',
      AcademicStructureController_define: 'BP-ASSESSMENT-DEFINE-001',
      UxJourneysCapabilitiesController_project: null,
    },
  },
  '/attendance/tracker': {
    screen: 'pages/attendance/AttendanceTracker.tsx',
    opens: [
      'AttendanceController_findAllRecords',
    ],
    operations: {
      AttendanceController_findAllRecords: null,
      AttendanceController_removeRecord: null,
      AttendanceController_updateRecord: null,
      AttendanceWriteController_bulkUpsertEntries: null,
      AttendanceWriteController_createRecord: null,
      AuthController_checkPermission: null,
      SecurityEventsController_logEvent: null,
    },
  },
  '/grades/manager': {
    screen: 'pages/grades/GradesManager.tsx',
    opens: [],
    operations: {
      // Dev's grade approver section and assessment pickers (J051, pull requests 1048, 1049).
      AcademicAssessmentAssignmentsController_mine: null,
      AcademicAssessmentAssignmentsController_school: null,
      AcademicAssessmentReadController_list: null,
      AcademicPublicationAppealsController_file: null,
      AcademicPublicationAppealsController_resolve: null,
      AcademicPublicationPublicationController_correct: 'BP-GRADE-CORRECT-001',
      AcademicPublicationPublicationController_publish: 'BP-GRADE-PUBLISH-001',
      AcademicPublicationPublicationController_withdraw: 'BP-GRADE-WITHDRAW-001',
      AcademicPublicationReadsController_history: 'BP-GRADE-APPROVE-001',
      AcademicPublicationReadsController_listPublished: 'BP-GRADE-PUBLISH-001',
      AcademicPublicationReadsController_listReviewQueue: null,
      AcademicPublicationReviewsController_decide: 'BP-GRADE-APPROVE-001',
      AcademicPublicationReviewsController_moderate: null,
      AssessmentsReadController_findAll: null,
      GpaProjectionController_current: null,
      GpaProjectionController_publish: null,
      GpaRuleController_activateRule: null,
      GpaRuleController_currentRule: null,
      GradingScaleVersionController_activateVersion: null,
      GradingScaleVersionController_currentVersion: null,
      'UNPUBLISHED GET /grades/transcript-readiness/gpa': null,
      UxJourneysCapabilitiesController_project: null,
    },
  },
  '/calendar': {
    screen: 'pages/Calendar.tsx',
    opens: [
      'CalendarEventsReadController_getEvents',
      'CalendarSettingsController_getSettings',
    ],
    operations: {
      AuthController_checkPermission: null,
      CalendarController_createEvent: null,
      CalendarController_deleteEvent: null,
      CalendarController_updateEvent: null,
      CalendarEventsReadController_getEvents: null,
      CalendarSettingsController_getSettings: null,
      ClassesController_findAll: null,
      DepartmentsController_findAll: null,
      MiscCalendarAttendeesController_addAttendees: null,
      OrganizationDetailController_getDetailedConfig: null,
      SecurityEventsController_logEvent: null,
    },
  },
  '/dashboard': {
    screen: 'pages/Dashboard.tsx',
    opens: [],
    operations: {
      AnalyticsController_getDashboardStats: null,
      BillingPlansController_getPlanTier: null,
      EntitlementsController_getEntitlementsForTenant: null,
      EntitlementsQuotaController_logDenial: null,
      EntitlementsSubscriptionController_getActivePlans: null,
      EntitlementsSubscriptionController_getPlanFeatures: null,
      EntitlementsSubscriptionController_getTenantSubscription: null,
      HodController_capabilities: null,
      OnboardingController_getOnboardingState: null,
      OrganizationBillingController_upgradePlan: null,
      UxJourneysCapabilitiesController_project: null,
    },
  },
};
