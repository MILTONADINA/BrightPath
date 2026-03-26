/**
 * Support staff, nurse, counselor, TVET, university, and tertiary route definitions.
 * Includes nurse/*, counselor/*, tvet/*, university/*, tertiary/*, and support staff dashboards.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Existing nurse/counselor route modules (spread into protected routes)
import { nurseRoutes } from "./nurse.routes";
import { counselorRoutes } from "./counselor.routes";

// TVET
const TVETDashboard = lazyWithRetry(() => import("@/pages/tvet/TVETDashboard"), "TVETDashboard");
const CompetencyUnits = lazyWithRetry(() => import("@/pages/tvet/CompetencyUnits"), "CompetencyUnits");
const CompetencyAssessments = lazyWithRetry(() => import("@/pages/tvet/CompetencyAssessments"), "CompetencyAssessments");
const IndustryAttachments = lazyWithRetry(() => import("@/pages/tvet/IndustryAttachments"), "IndustryAttachments");
const AttachmentLogbooks = lazyWithRetry(() => import("@/pages/tvet/AttachmentLogbooks"), "AttachmentLogbooks");
const CompetencySummaryPage = lazyWithRetry(() => import("@/pages/tvet/CompetencySummaryPage"), "CompetencySummaryPage");

// Tertiary Education
const CourseRegistration = lazyWithRetry(() => import("@/pages/tertiary/CourseRegistration"), "CourseRegistration");
const AcademicStanding = lazyWithRetry(() => import("@/pages/tertiary/AcademicStanding"), "AcademicStanding");
const TranscriptRequests = lazyWithRetry(() => import("@/pages/tertiary/TranscriptRequests"), "TranscriptRequests");
const CourseOfferingsPage = lazyWithRetry(() => import("@/pages/tertiary/CourseOfferingsPage"), "CourseOfferingsPage");
const ProgramCatalog = lazyWithRetry(() => import("@/pages/tertiary/ProgramCatalog"), "ProgramCatalog");

// University Admin Dashboards
const VCDashboard = lazyWithRetry(() => import("@/pages/university/vc/Dashboard"), "VCDashboard");
const DeanDashboard = lazyWithRetry(() => import("@/pages/university/dean/Dashboard"), "DeanDashboard");
const LecturerDashboard = lazyWithRetry(() => import("@/pages/university/lecturer/Dashboard"), "LecturerDashboard");
const RegistrarDashboard = lazyWithRetry(() => import("@/pages/university/registrar/Dashboard"), "RegistrarDashboard");
const DepartmentChairDashboard = lazyWithRetry(() => import("@/pages/university/department-chair/Dashboard"), "DepartmentChairDashboard");
const DVCDashboard = lazyWithRetry(() => import("@/pages/university/dvc/Dashboard"), "DVCDashboard");

// TVET Admin Dashboards
const TVETPrincipalDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/principal/Dashboard"), "TVETPrincipalDashboard");
const TVETInstructorDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/instructor/Dashboard"), "TVETInstructorDashboard");
const TVETLiaisonDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/liaison/Dashboard"), "TVETLiaisonDashboard");
const TVETHODDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/hod/Dashboard"), "TVETHODDashboard");
const WorkshopSupervisorDashboard = lazyWithRetry(() => import("@/pages/tvetadmin/workshop/Dashboard"), "WorkshopSupervisorDashboard");

// Support Staff Dashboards
const SecurityDashboard = lazyWithRetry(() => import("@/pages/support/security/Dashboard"), "SecurityDashboard");
const MatronDashboard = lazyWithRetry(() => import("@/pages/support/matron/Dashboard"), "MatronDashboard");
const WardenDashboard = lazyWithRetry(() => import("@/pages/support/warden/Dashboard"), "WardenDashboard");
const LibrarianDashboard = lazyWithRetry(() => import("@/pages/support/librarian/Dashboard"), "LibrarianDashboard");
const BursarDashboard = lazyWithRetry(() => import("@/pages/support/bursar/Dashboard"), "BursarDashboard");
const AlumniDashboard = lazyWithRetry(() => import("@/pages/support/alumni/Dashboard"), "AlumniDashboard");
const SportsCoachDashboard = lazyWithRetry(() => import("@/pages/support/sports/Dashboard"), "SportsCoachDashboard");
const LabTechnicianDashboard = lazyWithRetry(() => import("@/pages/support/lab/Dashboard"), "LabTechnicianDashboard");
const TransportOfficerDashboard = lazyWithRetry(() => import("@/pages/support/transport/Dashboard"), "TransportOfficerDashboard");
const ProcurementDashboard = lazyWithRetry(() => import("@/pages/support/procurement/Dashboard"), "ProcurementDashboard");
const MaintenanceDashboard = lazyWithRetry(() => import("@/pages/support/maintenance/Dashboard"), "MaintenanceDashboard");
const CateringDashboard = lazyWithRetry(() => import("@/pages/support/catering/Dashboard"), "CateringDashboard");
const ITSupportDashboard = lazyWithRetry(() => import("@/pages/support/it/Dashboard"), "ITSupportDashboard");
const StoresDashboard = lazyWithRetry(() => import("@/pages/support/stores/Dashboard"), "StoresDashboard");

// Nurse (inline routes, separate from the spread nurse.routes)
const NurseDashboard = lazyWithRetry(() => import("@/pages/nurse/NurseDashboard"), "NurseDashboard");
const MedicalRecords = lazyWithRetry(() => import("@/pages/nurse/MedicalRecords"), "MedicalRecords");
const ClinicVisits = lazyWithRetry(() => import("@/pages/nurse/ClinicVisits"), "ClinicVisits");

// Counselor
const CounselorDashboard = lazyWithRetry(() => import("@/pages/counselor/CounselorDashboard"), "CounselorDashboard");
const CounselingDashboard = lazyWithRetry(() => import("@/pages/counselor/CounselingDashboard"), "CounselingDashboard");

export { nurseRoutes, counselorRoutes };

export const supportRoutes: RouteObject[] = [
  // TVET Routes
  rbacRoute("/tvet/dashboard", TVETDashboard),
  rbacRoute("/tvet/units", CompetencyUnits),
  rbacRoute("/tvet/assessments", CompetencyAssessments),
  rbacRoute("/tvet/attachments", IndustryAttachments),
  rbacRoute("/tvet/attachments/:attachmentId/logbook", AttachmentLogbooks),
  rbacRoute("/tvet/competency-summary", CompetencySummaryPage),

  // Tertiary Education Routes
  rbacRoute("/tertiary/registration", CourseRegistration),
  rbacRoute("/tertiary/gpa", AcademicStanding),
  rbacRoute("/tertiary/transcripts", TranscriptRequests),
  rbacRoute("/tertiary/course-offerings", CourseOfferingsPage),
  rbacRoute("/tertiary/programs", ProgramCatalog),

  // University Admin Routes
  rbacRoute("/university/vc/dashboard", VCDashboard),
  rbacRoute("/university/dean/dashboard", DeanDashboard),
  rbacRoute("/university/lecturer/dashboard", LecturerDashboard),
  rbacRoute("/university/registrar/dashboard", RegistrarDashboard),
  rbacRoute("/university/department-chair/dashboard", DepartmentChairDashboard),
  rbacRoute("/university/dvc/dashboard", DVCDashboard),

  // TVET Admin Routes
  rbacRoute("/tvet/principal/dashboard", TVETPrincipalDashboard),
  rbacRoute("/tvet/instructor/dashboard", TVETInstructorDashboard),
  rbacRoute("/tvet/liaison/dashboard", TVETLiaisonDashboard),
  rbacRoute("/tvet/hod/dashboard", TVETHODDashboard),
  rbacRoute("/tvet/workshop/dashboard", WorkshopSupervisorDashboard),

  // Support Staff Dashboards
  rbacRoute("/security/dashboard", SecurityDashboard),
  rbacRoute("/matron/dashboard", MatronDashboard),
  rbacRoute("/warden/dashboard", WardenDashboard),
  rbacRoute("/librarian/dashboard", LibrarianDashboard),
  rbacRoute("/bursar/dashboard", BursarDashboard),
  rbacRoute("/alumni/dashboard", AlumniDashboard),
  rbacRoute("/sports/dashboard", SportsCoachDashboard),
  rbacRoute("/lab/dashboard", LabTechnicianDashboard),
  rbacRoute("/transport/dashboard", TransportOfficerDashboard),
  rbacRoute("/procurement/dashboard", ProcurementDashboard),
  rbacRoute("/maintenance/dashboard", MaintenanceDashboard),
  rbacRoute("/catering/dashboard", CateringDashboard),
  rbacRoute("/it/dashboard", ITSupportDashboard),
  rbacRoute("/stores/dashboard", StoresDashboard),

  // Nurse Routes (inline, separate from spread nurseRoutes)
  rbacRoute("/nurse/dashboard", NurseDashboard),
  rbacRoute("/nurse/records", NurseDashboard),
  rbacRoute("/nurse/visits", NurseDashboard),
  rbacRoute("/nurse/medical-records", MedicalRecords),
  rbacRoute("/nurse/clinic-visits", ClinicVisits),

  // Counselor Routes
  rbacRoute("/counselor/dashboard", CounselorDashboard),
  rbacRoute("/counselor/sessions", CounselorDashboard),
  rbacRoute("/counselor/welfare", CounselorDashboard),
  rbacRoute("/counseling", CounselingDashboard),
];
