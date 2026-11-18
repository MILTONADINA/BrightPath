/**
 * Student route definitions.
 * Includes all /student/* routes.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Student lazy imports
const StudentHome = lazyWithRetry(() => import("@/pages/student/StudentHome"), "StudentHome");
const StudentGrades = lazyWithRetry(() => import("@/pages/student/StudentGrades"), "StudentGrades");
const StudentAttendance = lazyWithRetry(() => import("@/pages/student/StudentAttendance"), "StudentAttendance");
const StudentTimetable = lazyWithRetry(() => import("@/pages/student/StudentTimetable"), "StudentTimetable");
const StudentMaterials = lazyWithRetry(() => import("@/pages/student/StudentMaterials"), "StudentMaterials");
const StudentFees = lazyWithRetry(() => import("@/pages/student/StudentFees"), "StudentFees");
const StudentAnnouncements = lazyWithRetry(() => import("@/pages/student/StudentAnnouncements"), "StudentAnnouncements");
const CounselingWelfarePage = lazyWithRetry(() => import("@/pages/student/CounselingWelfarePage"), "CounselingWelfarePage");
const StudentStatsDashboard = lazyWithRetry(() => import("@/pages/student/StudentStatsDashboard"), "StudentStatsDashboard");
const GuardiansManager = lazyWithRetry(() => import("@/pages/student/GuardiansManager"), "GuardiansManager");
const DisciplinaryManager = lazyWithRetry(() => import("@/pages/student/DisciplinaryManager"), "DisciplinaryManager");
const StudentServicesPage = lazyWithRetry(() => import("@/pages/student/StudentServicesPage"), "StudentServicesPage");
const StudentAssignments = lazyWithRetry(() => import("@/pages/student/StudentAssignments"), "StudentAssignments");
const StudentAssignmentDetail = lazyWithRetry(() => import("@/pages/student/StudentAssignmentDetail"), "StudentAssignmentDetail");
const QuizNeedsConnectionPage = lazyWithRetry(
  () => import("@/pages/lms/offline/QuizNeedsConnectionPage"),
  "QuizNeedsConnectionPage",
);
const TranscriptViewerPage = lazyWithRetry(
  () => import("@/pages/lms/offline/TranscriptViewerPage"),
  "TranscriptViewerPage",
);

export const studentRoutes: RouteObject[] = [
  rbacRoute("/student/home", StudentHome),
  rbacRoute("/student/grades", StudentGrades),
  rbacRoute("/student/attendance", StudentAttendance),
  rbacRoute("/student/timetable", StudentTimetable),
  rbacRoute("/student/materials", StudentMaterials),
  rbacRoute("/student/fees", StudentFees),
  rbacRoute("/student/announcements", StudentAnnouncements),
  rbacRoute("/student/counseling", CounselingWelfarePage),
  rbacRoute("/student/stats", StudentStatsDashboard),
  rbacRoute("/student/guardians", GuardiansManager),
  rbacRoute("/student/disciplinary", DisciplinaryManager),
  rbacRoute("/student/services", StudentServicesPage),
  // F-010: register the orphaned student-assignments page family. The list
  // navigates to :assignmentId and the detail's back button returns to the list.
  rbacRoute("/student/assignments", StudentAssignments),
  rbacRoute("/student/assignments/:assignmentId", StudentAssignmentDetail),
  // Feature 69: online-only quiz recovery and the material transcript viewer.
  // Both deny when the id is missing. Offline quizzes and print stay unauthorized.
  rbacRoute("/student/lms/quizzes/:quizId", QuizNeedsConnectionPage),
  rbacRoute("/student/lms/materials/:materialId/transcript", TranscriptViewerPage),
];
