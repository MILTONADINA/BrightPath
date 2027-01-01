/**
 * Support staff, nurse, counselor, TVET, university, and tertiary route definitions.
 * Includes nurse/*, counselor/*, tvet/*, university/*, tertiary/*, and support staff dashboards.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";
import { routesInBuild } from "./release-profile-routes";

// Existing nurse/counselor route modules (spread into protected routes)
import { nurseRoutes } from "./nurse.routes";
import { counselorRoutes } from "./counselor.routes";

// Feature 84 staff screens (tertiary admissions, progression, graduation)
import { tertiaryAdmissionsRoutes } from "@/pages/tertiary/admissions/routes";
import { tertiaryProgressionRoutes } from "@/pages/tertiary/progression/routes";
import { tertiaryGraduationRoutes } from "@/pages/tertiary/graduation/routes";

// TVET
const TVETDashboard = lazyWithRetry(() => import("@/pages/tvet/TVETDashboard"), "TVETDashboard");
const CompetencyUnits = lazyWithRetry(() => import("@/pages/tvet/CompetencyUnits"), "CompetencyUnits");
const CompetencyAssessments = lazyWithRetry(() => import("@/pages/tvet/CompetencyAssessments"), "CompetencyAssessments");
const IndustryAttachments = lazyWithRetry(() => import("@/pages/tvet/IndustryAttachments"), "IndustryAttachments");
const LeavePolicyPage = lazyWithRetry(() => import("@/pages/hr/school-leave/LeavePolicyPage"), "LeavePolicyPage");
const SchoolMyLeavePage = lazyWithRetry(() => import("@/pages/hr/school-leave/MyLeavePage"), "SchoolMyLeavePage");
const LeaveDecisionsPage = lazyWithRetry(() => import("@/pages/hr/school-leave/LeaveDecisionsPage"), "LeaveDecisionsPage");
const TvetGovernedPage = lazyWithRetry(() => import("@/pages/tvet/governed/TvetGovernedPage"), "TvetGovernedPage");
const AttachmentLogbooks = lazyWithRetry(() => import("@/pages/tvet/AttachmentLogbooks"), "AttachmentLogbooks");
const PlacementDetail = lazyWithRetry(() => import("@/pages/tvet/placement/PlacementDetail"), "PlacementDetail");
const SupervisorLogbookView = lazyWithRetry(() => import("@/pages/tvet/logbook/SupervisorLogbookView"), "SupervisorLogbookView");
const CompetencySummaryPage = lazyWithRetry(() => import("@/pages/tvet/CompetencySummaryPage"), "CompetencySummaryPage");
const CompetencyAwardsPage = lazyWithRetry(() => import("@/pages/tvet/competency-awards/CompetencyAwardsPage"), "CompetencyAwardsPage");
const AuthorityRulesPage = lazyWithRetry(() => import("@/pages/tvet/authority-rules/AuthorityRulesPage"), "AuthorityRulesPage");

// Tertiary Education
const CourseRegistration = lazyWithRetry(() => import("@/pages/tertiary/CourseRegistration"), "CourseRegistration");
const AcademicStanding = lazyWithRetry(() => import("@/pages/tertiary/AcademicStanding"), "AcademicStanding");
const TranscriptRequests = lazyWithRetry(() => import("@/pages/tertiary/TranscriptRequests"), "TranscriptRequests");
const CourseOfferingsPage = lazyWithRetry(() => import("@/pages/tertiary/CourseOfferingsPage"), "CourseOfferingsPage");
const ProgramCatalog = lazyWithRetry(() => import("@/pages/tertiary/ProgramCatalog"), "ProgramCatalog");
// Feature 88 staff screens (US-88.8 offerings, US-88.9 catalogue); backend capability grants decide every action
const TertiaryOfferingPublicationPage = lazyWithRetry(() => import("@/pages/tertiary/staff/OfferingPublicationPage"), "TertiaryOfferingPublicationPage");
const TertiaryCatalogueAuthoringPage = lazyWithRetry(() => import("@/pages/tertiary/staff/CatalogueAuthoringPage"), "TertiaryCatalogueAuthoringPage");

// Tertiary Examinations (feature 87). Staff screens; every write is refused by the
// backend until an exam capability grant source exists (OWNER-GRANT-001).
const TertiaryExamsHome = lazyWithRetry(() => import("@/pages/tertiary/exams/TertiaryExamsHome"), "TertiaryExamsHome");
const ExamModesPage = lazyWithRetry(() => import("@/pages/tertiary/exams/ExamModesPage"), "ExamModesPage");
const ExamPeriodsPage = lazyWithRetry(() => import("@/pages/tertiary/exams/ExamPeriodsPage"), "ExamPeriodsPage");
const ExamRegistrationsPage = lazyWithRetry(() => import("@/pages/tertiary/exams/ExamRegistrationsPage"), "ExamRegistrationsPage");
const ExamSlipPage = lazyWithRetry(() => import("@/pages/tertiary/exams/ExamSlipPage"), "ExamSlipPage");
const TimetableBuilderPage = lazyWithRetry(() => import("@/pages/tertiary/exams-schedule/TimetableBuilderPage"), "TimetableBuilderPage");
const ExamVenuesPage = lazyWithRetry(() => import("@/pages/tertiary/exams-schedule/ExamVenuesPage"), "ExamVenuesPage");
const SeatingPlansPage = lazyWithRetry(() => import("@/pages/tertiary/exams-schedule/SeatingPlansPage"), "SeatingPlansPage");
const InvigilatorsPage = lazyWithRetry(() => import("@/pages/tertiary/exams-schedule/InvigilatorsPage"), "InvigilatorsPage");
const EligibilityPage = lazyWithRetry(() => import("@/pages/tertiary/exams-schedule/EligibilityPage"), "EligibilityPage");
const ExamResultsPage = lazyWithRetry(() => import("@/pages/tertiary/exams-results/ResultsPage"), "ExamResultsPage");
const ExamCustodyPage = lazyWithRetry(() => import("@/pages/tertiary/exams-results/CustodyPage"), "ExamCustodyPage");
const ExamReportsPage = lazyWithRetry(() => import("@/pages/tertiary/exams-results/ExamReportsPage"), "ExamReportsPage");

// University Admin Dashboards
const VCDashboard = lazyWithRetry(() => import("@/pages/university/vc/Dashboard"), "VCDashboard");
const DeanDashboard = lazyWithRetry(() => import("@/pages/university/dean/Dashboard"), "DeanDashboard");
const LecturerDashboard = lazyWithRetry(() => import("@/pages/university/lecturer/Dashboard"), "LecturerDashboard");
const RegistrarDashboard = lazyWithRetry(() => import("@/pages/university/registrar/Dashboard"), "RegistrarDashboard");
const DepartmentChairDashboard = lazyWithRetry(() => import("@/pages/university/department-chair/Dashboard"), "DepartmentChairDashboard");
const DVCDashboard = lazyWithRetry(() => import("@/pages/university/dvc/Dashboard"), "DVCDashboard");
const ResearchSupervisionPage = lazyWithRetry(() => import("@/pages/university/research-supervision/ResearchSupervisionPage"), "ResearchSupervisionPage");
const CourseCataloguePage = lazyWithRetry(() => import("@/pages/university/course-catalogue/CourseCataloguePage"), "CourseCataloguePage");
const AcademicStructurePage = lazyWithRetry(() => import("@/pages/university/AcademicStructurePage"), "AcademicStructurePage");
const ResearchCatalogue = lazyWithRetry(() => import("@/pages/university/research-catalogue/ResearchCatalogue"), "ResearchCatalogue");
const ResearchExaminationPage = lazyWithRetry(() => import("@/pages/university/research-examination/ExaminationPage"), "ResearchExaminationPage");
const StructureVersionsPage = lazyWithRetry(() => import("@/pages/university/structure-versions/StructureVersionsPage"), "StructureVersionsPage");
const ProfessionalRegistrationPage = lazyWithRetry(() => import("@/pages/university/professional-registration/ProfessionalRegistrationPage"), "ProfessionalRegistrationPage");

// TVET Admin Dashboards
const TVETPrincipalDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/principal/Dashboard"), "TVETPrincipalDashboard");
const TVETInstructorDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/instructor/Dashboard"), "TVETInstructorDashboard");
const TVETLiaisonDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/liaison/Dashboard"), "TVETLiaisonDashboard");
const TVETHODDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/hod/Dashboard"), "TVETHODDashboard");
const WorkshopSupervisorDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/workshop/Dashboard"), "WorkshopSupervisorDashboard");

// Support Staff Dashboards
const SecurityEntryProcedures = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityEntryProcedures"), "SecurityEntryProcedures");
const SecurityRoundAppointments = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityRoundAppointments"), "SecurityRoundAppointments");
const SecurityRecordRound = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityRecordRound"), "SecurityRecordRound");
const SecurityRetentionPolicies = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityRetentionPolicies"), "SecurityRetentionPolicies");
const SecurityDashboard = lazyWithRetry(() => import("@/pages/support/security/Dashboard"), "SecurityDashboard");
// Feature 33 security operations (US-33.1, US-33.3..US-33.5; FR-008, FR-009)
const SecurityVisitorRegister = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityVisitorRegister"), "SecurityVisitorRegister");
const SecurityRoundsOverview = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityRoundsOverview"), "SecurityRoundsOverview");
const SecurityIncidentReview = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityIncidentReview"), "SecurityIncidentReview");
const SecurityWorkOrders = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityWorkOrders"), "SecurityWorkOrders");
const SecurityWorkOrderTypes = lazyWithRetry(() => import("@/pages/support/security-ops/SecurityWorkOrderTypes"), "SecurityWorkOrderTypes");
const SecuritySiteSafety = lazyWithRetry(() => import("@/pages/support/security-ops/SecuritySiteSafety"), "SecuritySiteSafety");
const MatronDashboard = lazyWithRetry(() => import("@/pages/support/matron/Dashboard"), "MatronDashboard");
const WardenDashboard = lazyWithRetry(() => import("@/pages/support/warden/Dashboard"), "WardenDashboard");
const LibrarianDashboard = lazyWithRetry(() => import("@/pages/support/librarian/Dashboard"), "LibrarianDashboard");
const BursarDashboard = lazyWithRetry(() => import("@/pages/support/bursar/Dashboard"), "BursarDashboard");
const EnterReceiptPage = lazyWithRetry(() => import("@/pages/alumni/outcomes-receipts/EnterReceiptPage"), "EnterReceiptPage");
const VerifyReceiptPage = lazyWithRetry(() => import("@/pages/alumni/outcomes-receipts/VerifyReceiptPage"), "VerifyReceiptPage");
const AlumniDashboard = lazyWithRetry(() => import("@/pages/support/alumni/Dashboard"), "AlumniDashboard");
// Feature 45: alumni mentorship review queue and relationship detail (server-authoritative capabilities)
const MentorshipReviewQueue = lazyWithRetry(() => import("@/pages/alumni/mentorship/MentorshipReviewQueue"), "MentorshipReviewQueue");
const MentorshipRelationshipDetail = lazyWithRetry(() => import("@/pages/alumni/mentorship/MentorshipRelationshipDetail"), "MentorshipRelationshipDetail");
// Feature 45: grant-bound alumni directory search (alumni.directory.search, server-authoritative)
const AlumniDirectorySearchPage = lazyWithRetry(() => import("@/pages/alumni/directory/AlumniDirectorySearch"), "AlumniDirectorySearchPage");
// Feature 45: programme report with not-collected semantics (mentorship.report, server-authoritative)
const ProgrammeReport = lazyWithRetry(() => import("@/pages/alumni/programme-report/ProgrammeReport"), "ProgrammeReport");
// Feature 45: success-story editor (alumni.story.publish, server-authoritative; post-launch, no nav entry)
const SuccessStoryEditor = lazyWithRetry(() => import("@/pages/alumni/success-stories/SuccessStoryEditor"), "SuccessStoryEditor");
const SportsCoachDashboard = lazyWithRetry(() => import("@/pages/support/sports/Dashboard"), "SportsCoachDashboard");
const LabTechnicianDashboard = lazyWithRetry(() => import("@/pages/support/lab/Dashboard"), "LabTechnicianDashboard");
const TransportOfficerDashboard = lazyWithRetry(() => import("@/pages/support/transport/Dashboard"), "TransportOfficerDashboard");
const MaintenanceDashboard = lazyWithRetry(() => import("@/pages/support/maintenance/Dashboard"), "MaintenanceDashboard");
const CateringDashboard = lazyWithRetry(() => import("@/pages/support/catering/Dashboard"), "CateringDashboard");
// Feature 20 (ICT support), FR-005: the route is mounted, but the server denies
// every /it-support operation (the global ReleaseAdmissionGuard plus the ICT
// release guard) until an approved release profile names a BP-ICT row; the page
// then shows only its denied state. Mounting this route never enables an operation.
const ITSupportDashboard = lazyWithRetry(() => import("@/pages/support/it/Dashboard"), "ITSupportDashboard");
const StoresDashboard = lazyWithRetry(() => import("@/pages/support/stores/Dashboard"), "StoresDashboard");

// Alumni outcomes and international claims (feature 49; staff only)
const EmploymentOutcomesReport = lazyWithRetry(() => import("@/pages/alumni/outcomes/EmploymentOutcomesReport"), "EmploymentOutcomesReport");
const AlumniGeographyView = lazyWithRetry(() => import("@/pages/alumni/outcomes/GeographyView"), "AlumniGeographyView");
const AlumniJourneyEvidence = lazyWithRetry(() => import("@/pages/alumni/international/JourneyEvidence"), "AlumniJourneyEvidence");
const AlumniInternationalTransfers = lazyWithRetry(() => import("@/pages/alumni/international/InternationalTransfers"), "AlumniInternationalTransfers");


export { nurseRoutes, counselorRoutes };

const ProgrammeEnrolmentsPage = lazyWithRetry(() => import("@/pages/tertiary/ProgrammeEnrolmentsPage"), "ProgrammeEnrolmentsPage");
const AcademicPeriodsPage = lazyWithRetry(() => import("@/pages/tertiary/academic-periods/AcademicPeriodsPage"), "AcademicPeriodsPage");

export const supportRoutes: RouteObject[] = [
  rbacRoute("/tertiary/academic-periods", AcademicPeriodsPage),
  rbacRoute("/tertiary/enrolments", ProgrammeEnrolmentsPage),
  // TVET Routes
  rbacRoute("/tvet/dashboard", TVETDashboard),
  rbacRoute("/tvet/units", CompetencyUnits),
  rbacRoute("/tvet/assessments", CompetencyAssessments),
  rbacRoute("/tvet/attachments", IndustryAttachments),
  rbacRoute("/tvet/governed-records", TvetGovernedPage),
  rbacRoute("/school-leave/policy", LeavePolicyPage),
  rbacRoute("/school-leave/mine", SchoolMyLeavePage),
  rbacRoute("/school-leave/decisions", LeaveDecisionsPage),
  rbacRoute("/tvet/attachments/:attachmentId/logbook", AttachmentLogbooks),
  rbacRoute("/tvet/attachments/:attachmentId/placement", PlacementDetail),
  rbacRoute("/tvet/supervisor/placements/:placementId/logbook", SupervisorLogbookView),
  rbacRoute("/tvet/competency-summary", CompetencySummaryPage),
  rbacRoute("/tvet/competency-awards", CompetencyAwardsPage),
  rbacRoute("/tvet/authority-rules", AuthorityRulesPage),

  // Tertiary Education Routes
  rbacRoute("/tertiary/registration", CourseRegistration),
  rbacRoute("/tertiary/gpa", AcademicStanding),
  rbacRoute("/tertiary/transcripts", TranscriptRequests),
  rbacRoute("/tertiary/course-offerings", CourseOfferingsPage),
  rbacRoute("/tertiary/programs", ProgramCatalog),
  ...tertiaryAdmissionsRoutes,
  ...tertiaryProgressionRoutes,
  ...tertiaryGraduationRoutes,

  // Tertiary Examination Routes (feature 87)
  rbacRoute("/tertiary/exams", TertiaryExamsHome),
  rbacRoute("/tertiary/exams/modes", ExamModesPage),
  rbacRoute("/tertiary/exams/periods", ExamPeriodsPage),
  rbacRoute("/tertiary/exams/registrations", ExamRegistrationsPage),
  rbacRoute("/tertiary/exams/slips", ExamSlipPage),
  rbacRoute("/tertiary/exams/timetable", TimetableBuilderPage),
  rbacRoute("/tertiary/exams/venues", ExamVenuesPage),
  rbacRoute("/tertiary/exams/seating", SeatingPlansPage),
  rbacRoute("/tertiary/exams/invigilators", InvigilatorsPage),
  rbacRoute("/tertiary/exams/eligibility", EligibilityPage),
  rbacRoute("/tertiary/exams/results", ExamResultsPage),
  rbacRoute("/tertiary/exams/custody", ExamCustodyPage),
  rbacRoute("/tertiary/exams/reports", ExamReportsPage),
  rbacRoute("/tertiary/offerings/publish", TertiaryOfferingPublicationPage),
  rbacRoute("/tertiary/catalogue", TertiaryCatalogueAuthoringPage),

  // University Admin Routes
  rbacRoute("/university/vc/dashboard", VCDashboard),
  rbacRoute("/university/dean/dashboard", DeanDashboard),
  rbacRoute("/university/lecturer/dashboard", LecturerDashboard),
  rbacRoute("/university/registrar/dashboard", RegistrarDashboard),
  rbacRoute("/university/department-chair/dashboard", DepartmentChairDashboard),
  rbacRoute("/university/dvc/dashboard", DVCDashboard),
  rbacRoute("/university/course-catalogue", CourseCataloguePage),
  rbacRoute("/university/academic-structure", AcademicStructurePage),
  rbacRoute("/university/research/supervision", ResearchSupervisionPage),
  rbacRoute("/university/research-catalogue", ResearchCatalogue),
  rbacRoute("/university/research/examination", ResearchExaminationPage),
  rbacRoute("/university/structure-versions", StructureVersionsPage),
  rbacRoute("/university/professional-registration", ProfessionalRegistrationPage),

  // TVET Admin Routes
  rbacRoute("/tvet/principal/dashboard", TVETPrincipalDashboard),
  rbacRoute("/tvet/instructor/dashboard", TVETInstructorDashboard),
  rbacRoute("/tvet/liaison/dashboard", TVETLiaisonDashboard),
  rbacRoute("/tvet/hod/dashboard", TVETHODDashboard),
  rbacRoute("/tvet/workshop/dashboard", WorkshopSupervisorDashboard),

  // Support Staff Dashboards
  rbacRoute("/security/dashboard", SecurityDashboard),
  rbacRoute("/security/visitor-entries", SecurityVisitorRegister),
  rbacRoute("/security/rounds", SecurityRoundsOverview),
  rbacRoute("/security/incidents", SecurityIncidentReview),
  rbacRoute("/security/work-orders", SecurityWorkOrders),
  rbacRoute("/security/work-order-types", SecurityWorkOrderTypes),
  rbacRoute("/security/site-safety", SecuritySiteSafety),
  rbacRoute("/security/entry-procedures", SecurityEntryProcedures),
  rbacRoute("/security/round-appointments", SecurityRoundAppointments),
  rbacRoute("/security/record-round", SecurityRecordRound),
  rbacRoute("/security/retention-policies", SecurityRetentionPolicies),
  rbacRoute("/matron/dashboard", MatronDashboard),
  rbacRoute("/warden/dashboard", WardenDashboard),
  rbacRoute("/librarian/dashboard", LibrarianDashboard),
  rbacRoute("/bursar/dashboard", BursarDashboard),
  // Features 44-50: alumni is outside FIRST_SCHOOL_PORTAL_V1 (release-profile-routes.ts).
  ...routesInBuild([
    rbacRoute("/alumni/dashboard", AlumniDashboard),
    rbacRoute("/alumni/mentorship/review", MentorshipReviewQueue),
    rbacRoute("/alumni/mentorship/relationships/:id", MentorshipRelationshipDetail),
    rbacRoute("/alumni/directory", AlumniDirectorySearchPage),
    rbacRoute("/alumni/mentorship/programme-report", ProgrammeReport),
    rbacRoute("/alumni/success-stories", SuccessStoryEditor),
    rbacRoute("/alumni/outcomes/employment", EmploymentOutcomesReport),
    rbacRoute("/alumni/outcomes/geography", AlumniGeographyView),
    rbacRoute("/alumni/journeys", AlumniJourneyEvidence),
    rbacRoute("/alumni/outcomes/receipts/enter", EnterReceiptPage),
    rbacRoute("/alumni/outcomes/receipts/verify", VerifyReceiptPage),
    rbacRoute("/alumni/international", AlumniInternationalTransfers),
  ]),
  rbacRoute("/sports/dashboard", SportsCoachDashboard),
  rbacRoute("/lab/dashboard", LabTechnicianDashboard),
  rbacRoute("/transport/dashboard", TransportOfficerDashboard),
  rbacRoute("/maintenance/dashboard", MaintenanceDashboard),
  rbacRoute("/catering/dashboard", CateringDashboard),
  rbacRoute("/it/dashboard", ITSupportDashboard),
  rbacRoute("/stores/dashboard", StoresDashboard),

  // Nurse & Counselor routes are defined in nurse.routes.tsx and counselor.routes.tsx
  // (spread via nurseRoutes / counselorRoutes exports)
];
