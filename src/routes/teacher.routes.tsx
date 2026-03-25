/**
 * Teacher route definitions.
 */

import { RouteObject } from "react-router-dom";
import { rbacRoute, createRBACRoute, RoleBasedLayout } from "./route-helpers";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Teacher lazy imports
const TeacherHome = lazyWithRetry(() => import("@/pages/teacher/TeacherHome"), "TeacherHome");
const MyClasses = lazyWithRetry(() => import("@/pages/teacher/MyClasses"), "MyClasses");
const TeacherAttendance = lazyWithRetry(
  () => import("@/pages/teacher/TeacherAttendance"),
  "TeacherAttendance"
);
const TeacherAssessments = lazyWithRetry(
  () => import("@/pages/teacher/TeacherAssessments"),
  "TeacherAssessments"
);
const GradeEntry = lazyWithRetry(() => import("@/pages/teacher/GradeEntry"), "GradeEntry");
const GradeEntryDetail = lazyWithRetry(() => import("@/pages/teacher/GradeEntryDetail"), "GradeEntryDetail");
const Materials = lazyWithRetry(() => import("@/pages/teacher/Materials"), "Materials");
const TeacherTimetable = lazyWithRetry(() => import("@/pages/teacher/TeacherTimetable"), "TeacherTimetable");
const TeacherMessages = lazyWithRetry(() => import("@/pages/teacher/TeacherMessages"), "TeacherMessages");
const TeacherAnalytics = lazyWithRetry(() => import("@/pages/teacher/TeacherAnalytics"), "TeacherAnalytics");
const CourseMaterials = lazyWithRetry(() => import("@/pages/teacher/CourseMaterials"), "CourseMaterials");
const CoursesManagement = lazyWithRetry(() => import("@/pages/courses/CoursesManagement"), "CoursesManagement");
const _TeacherCoursesPage = lazyWithRetry(() => import("@/pages/teacher/TeacherCoursesPage"), "TeacherCoursesPage");
const AssignmentReminderConfig = lazyWithRetry(() => import("@/pages/teacher/AssignmentReminderConfig"), "AssignmentReminderConfig");

export const teacherRoutes: RouteObject[] = [
  rbacRoute("/teacher/home", TeacherHome),
  rbacRoute("/teacher/dashboard", TeacherHome),
  rbacRoute("/teacher/my-classes", MyClasses),
  rbacRoute("/teacher/attendance", TeacherAttendance),
  rbacRoute("/teacher/assessments", TeacherAssessments),
  {
    path: "/teacher/grade-entry",
    element: <RoleBasedLayout />,
    children: [
      {
        index: true,
        element: createRBACRoute("/teacher/grade-entry", GradeEntry),
      },
      {
        path: ":assessmentId",
        element: createRBACRoute("/teacher/grade-entry/:assessmentId", GradeEntryDetail),
      },
    ],
  },
  rbacRoute("/teacher/materials", Materials),
  rbacRoute("/teacher/courses", CoursesManagement),
  rbacRoute("/teacher/timetable", TeacherTimetable),
  rbacRoute("/teacher/messages", TeacherMessages),
  rbacRoute("/teacher/analytics", TeacherAnalytics),
  rbacRoute("/teacher/course-materials", CourseMaterials),
  rbacRoute("/teacher/assignment-reminders", AssignmentReminderConfig),
];
