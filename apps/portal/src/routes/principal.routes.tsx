/**
 * Principal route definitions.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Principal lazy imports
const PrincipalDashboard = lazyWithRetry(() => import("@/pages/principal/PrincipalDashboard"), "PrincipalDashboard");
const Approvals = lazyWithRetry(() => import("@/pages/principal/Approvals"), "Approvals");
const GradeRelease = lazyWithRetry(() => import("@/pages/principal/GradeRelease"), "GradeRelease");
const Broadcast = lazyWithRetry(() => import("@/pages/principal/Broadcast"), "Broadcast");
const PrincipalReports = lazyWithRetry(() => import("@/pages/principal/PrincipalReports"), "PrincipalReports");
// Feature 37 US-37.4: one bounded report projection (GET /reports/:projection).
const ReportProjectionView = lazyWithRetry(() => import("@/pages/principal/ReportProjectionView"), "ReportProjectionView");
const HODAuditTool = lazyWithRetry(() => import("@/pages/principal/HODAuditTool"), "HODAuditTool");
const CoursesManagement = lazyWithRetry(() => import("@/pages/courses/CoursesManagement"), "CoursesManagement");

// Pre-Primary / Kindergarten (ECD)
const ECDDashboard = lazyWithRetry(() => import("@/pages/preprimary/ECDDashboard"), "ECDDashboard");
const DevelopmentMilestones = lazyWithRetry(() => import("@/pages/preprimary/DevelopmentMilestones"), "DevelopmentMilestones");
const MealsNaps = lazyWithRetry(() => import("@/pages/preprimary/MealsNaps"), "MealsNaps");
const DailyReports = lazyWithRetry(() => import("@/pages/preprimary/DailyReports"), "DailyReports");
const ToiletTraining = lazyWithRetry(() => import("@/pages/preprimary/ToiletTraining"), "ToiletTraining");
const ActivityAssessment = lazyWithRetry(() => import("@/pages/preprimary/ActivityAssessment"), "ActivityAssessment");

// Primary School
const PrimarySchoolDashboard = lazyWithRetry(() => import("@/pages/primary/PrimaryDashboard"), "PrimarySchoolDashboard");
const HomeworkTracker = lazyWithRetry(() => import("@/pages/primary/HomeworkTracker"), "HomeworkTracker");
const ReadingProgram = lazyWithRetry(() => import("@/pages/primary/ReadingProgram"), "ReadingProgram");
const CATManagement = lazyWithRetry(() => import("@/pages/primary/CATManagement"), "CATManagement");
const PrefectSystem = lazyWithRetry(() => import("@/pages/primary/PrefectSystem"), "PrefectSystem");
const KCPEPrep = lazyWithRetry(() => import("@/pages/primary/KCPEPrep"), "KCPEPrep");

// Junior Secondary School
const JSSPrincipalDashboard = lazyWithRetry(() => import("@/pages/jss/JSSPrincipalDashboard"), "JSSPrincipalDashboard");
const ClubsManagement = lazyWithRetry(() => import("@/pages/jss/ClubsManagement"), "ClubsManagement");
const SubjectStreaming = lazyWithRetry(() => import("@/pages/jss/SubjectStreaming"), "SubjectStreaming");
const PracticalAssessments = lazyWithRetry(() => import("@/pages/jss/PracticalAssessments"), "PracticalAssessments");
const CareerExploration = lazyWithRetry(() => import("@/pages/jss/CareerExploration"), "CareerExploration");
const BECEPrep = lazyWithRetry(() => import("@/pages/jss/BECEPrep"), "BECEPrep");

// Secondary School
const SecondaryPrincipalDashboard = lazyWithRetry(() => import("@/pages/secondary/SecondaryPrincipalDashboard"), "SecondaryPrincipalDashboard");
const SubjectCombinations = lazyWithRetry(() => import("@/pages/secondary/SubjectCombinations"), "SubjectCombinations");
const UniversityApplications = lazyWithRetry(() => import("@/pages/secondary/UniversityApplications"), "UniversityApplications");
const KCSEAnalytics = lazyWithRetry(() => import("@/pages/secondary/KCSEAnalytics"), "KCSEAnalytics");
const CareerCounseling = lazyWithRetry(() => import("@/pages/secondary/CareerCounseling"), "CareerCounseling");
const FormStreaming = lazyWithRetry(() => import("@/pages/secondary/FormStreaming"), "FormStreaming");
const PrefectBoard = lazyWithRetry(() => import("@/pages/secondary/PrefectBoard"), "PrefectBoard");

export const principalRoutes: RouteObject[] = [
  // Principal
  rbacRoute("/principal/dashboard", PrincipalDashboard),
  rbacRoute("/principal/approvals", Approvals),
  rbacRoute("/principal/grade-release", GradeRelease),
  rbacRoute("/principal/broadcast", Broadcast),
  rbacRoute("/principal/reports", PrincipalReports),
  rbacRoute("/principal/reports/projections/:projection", ReportProjectionView),
  rbacRoute("/principal/hod-audit", HODAuditTool),
  rbacRoute("/principal/courses", CoursesManagement),

  // Pre-Primary / Kindergarten Routes
  rbacRoute("/preprimary", ECDDashboard),
  rbacRoute("/preprimary/milestones", DevelopmentMilestones),
  rbacRoute("/preprimary/meals", MealsNaps),
  rbacRoute("/preprimary/daily-reports", DailyReports),
  rbacRoute("/preprimary/toilet-training", ToiletTraining),
  rbacRoute("/preprimary/activity-assessment", ActivityAssessment),

  // Primary School Routes
  rbacRoute("/primary", PrimarySchoolDashboard),
  rbacRoute("/primary/homework", HomeworkTracker),
  rbacRoute("/primary/reading", ReadingProgram),
  rbacRoute("/primary/cats", CATManagement),
  rbacRoute("/primary/prefects", PrefectSystem),
  rbacRoute("/primary/kcpe", KCPEPrep),

  // Junior Secondary School Routes
  rbacRoute("/jss", JSSPrincipalDashboard),
  rbacRoute("/jss/clubs", ClubsManagement),
  rbacRoute("/jss/streaming", SubjectStreaming),
  rbacRoute("/jss/practicals", PracticalAssessments),
  rbacRoute("/jss/career-exploration", CareerExploration),
  rbacRoute("/jss/bece", BECEPrep),

  // Secondary School Routes
  rbacRoute("/secondary", SecondaryPrincipalDashboard),
  rbacRoute("/secondary/combinations", SubjectCombinations),
  rbacRoute("/secondary/university", UniversityApplications),
  rbacRoute("/secondary/kcse", KCSEAnalytics),
  rbacRoute("/secondary/careers", CareerCounseling),
  rbacRoute("/secondary/streaming", FormStreaming),
  rbacRoute("/secondary/prefects", PrefectBoard),
];
