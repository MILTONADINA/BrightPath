/**
 * Exam officer route definitions.
 * Includes /exam/* and /exams/* routes.
 */

import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { RouteObject } from "react-router-dom";
import { rbacRoute } from "./route-helpers";

// Exam lazy imports
const ExamDashboard = lazyWithRetry(() => import("@/pages/exam/ExamDashboard"), "ExamDashboard");
const AssessmentsManager = lazyWithRetry(() => import("@/pages/exam/AssessmentsManager"), "AssessmentsManager");
const Completeness = lazyWithRetry(() => import("@/pages/exam/CompletenessCheck"), "Completeness");
const ExamTimetable = lazyWithRetry(() => import("@/pages/exam/ExamTimetable"), "ExamTimetable");
const ExamReports = lazyWithRetry(() => import("@/pages/exam/ExamReports"), "ExamReports");
const ExamSessionManagement = lazyWithRetry(() => import("@/pages/exam/ExamSessionManagement"), "ExamSessionManagement");
const ExamSeatingPage = lazyWithRetry(() => import("@/pages/exam/ExamSeatingPage"), "ExamSeatingPage");
const InvigilatorSchedule = lazyWithRetry(() => import("@/pages/exam/InvigilatorSchedule").then(module => ({ default: module.InvigilatorSchedulePage })), "InvigilatorSchedule");
const TertiaryExamsDashboard = lazyWithRetry(() => import("@/pages/exams/TertiaryExamsDashboard"), "TertiaryExamsDashboard");

const NationalExamResultsPage = lazyWithRetry(() => import("@/pages/exams/national-results/NationalExamResultsPage"), "NationalExamResultsPage");
const TertiaryHostelsPage = lazyWithRetry(() => import("@/pages/tertiary/hostels/TertiaryHostelsPage"), "TertiaryHostelsPage");

export const examRoutes: RouteObject[] = [
  rbacRoute("/exam/dashboard", ExamDashboard),
  rbacRoute("/exam/assessments-manager", AssessmentsManager),
  rbacRoute("/exam/completeness", Completeness),
  rbacRoute("/exam/timetable", ExamTimetable),
  rbacRoute("/exam/reports", ExamReports),
  rbacRoute("/exam/sessions", ExamSessionManagement),
  rbacRoute("/exams/:id/seating", ExamSeatingPage),
  rbacRoute("/exams/invigilation", InvigilatorSchedule),
  rbacRoute("/exams/tertiary", TertiaryExamsDashboard),
  rbacRoute("/exams/national-results", NationalExamResultsPage),
  rbacRoute("/tertiary/hostels", TertiaryHostelsPage),
];
