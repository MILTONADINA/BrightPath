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
const AssignmentReminderConfig = lazyWithRetry(() => import("@/pages/teacher/AssignmentReminderConfig"), "AssignmentReminderConfig");
const TeacherAssignmentsPage = lazyWithRetry(() => import("@/pages/teacher/TeacherAssignmentsPage"), "TeacherAssignmentsPage");
const CreateAssignment = lazyWithRetry(() => import("@/pages/teacher/CreateAssignment"), "CreateAssignment");
const AssignmentSubmissions = lazyWithRetry(() => import("@/pages/teacher/AssignmentSubmissions"), "AssignmentSubmissions");
const LMSDashboard = lazyWithRetry(() => import("@/pages/teacher/LMSDashboard"), "LMSDashboard");
// Feature 72 (FR-002 / FR-004): teacher live-lesson screens. Every operation is
// authorized and release-admitted by NestJS; learner join routes stay out of
// scope until LB-08 approves them.
const LiveLessonsPage = lazyWithRetry(() => import("@/pages/lms/video/routes/LiveLessonsPage"), "LiveLessonsPage");
const LiveLessonSchedulePage = lazyWithRetry(
  () => import("@/pages/lms/video/routes/LiveLessonSchedulePage"),
  "LiveLessonSchedulePage"
);
const LiveLessonJoinPage = lazyWithRetry(() => import("@/pages/lms/video/routes/LiveLessonJoinPage"), "LiveLessonJoinPage");
const LiveLessonRecordingPage = lazyWithRetry(
  () => import("@/pages/lms/video/routes/LiveLessonRecordingPage"),
  "LiveLessonRecordingPage"
);

export const teacherRoutes: RouteObject[] = [
  // The third argument names the teacher navigation entry (P1-56 release gate).
  rbacRoute("/teacher/home", TeacherHome, "/teacher/home"),
  rbacRoute("/teacher/dashboard", TeacherHome, "/teacher/home"),
  rbacRoute("/teacher/my-classes", MyClasses, "/teacher/my-classes"),
  rbacRoute("/teacher/attendance", TeacherAttendance, "/teacher/attendance"),
  rbacRoute("/teacher/assessments", TeacherAssessments, "/teacher/assessments"),
  {
    path: "/teacher/grade-entry",
    element: <RoleBasedLayout />,
    children: [
      {
        index: true,
        element: createRBACRoute("/teacher/grade-entry", GradeEntry, "/teacher/grade-entry"),
      },
      {
        path: ":assessmentId",
        element: createRBACRoute("/teacher/grade-entry/:assessmentId", GradeEntryDetail, "/teacher/grade-entry/:assessmentId"),
      },
    ],
  },
  rbacRoute("/teacher/materials", Materials, "/teacher/materials"),
  rbacRoute("/teacher/courses", CoursesManagement),
  rbacRoute("/teacher/timetable", TeacherTimetable, "/teacher/timetable"),
  rbacRoute("/teacher/messages", TeacherMessages, "/teacher/messages"),
  rbacRoute("/teacher/analytics", TeacherAnalytics, "/teacher/analytics"),
  rbacRoute("/teacher/course-materials", CourseMaterials),
  rbacRoute("/teacher/assignment-reminders", AssignmentReminderConfig),
  rbacRoute("/teacher/lms", LMSDashboard),
  rbacRoute("/teacher/lms/live-lessons", LiveLessonsPage),
  rbacRoute("/teacher/lms/live-lessons/schedule/:classId/:subjectId", LiveLessonSchedulePage),
  rbacRoute("/teacher/lms/live-lessons/:lessonId/join", LiveLessonJoinPage),
  rbacRoute("/teacher/lms/live-lessons/:lessonId/recording", LiveLessonRecordingPage),
  {
    path: "/teacher/assignments",
    element: <RoleBasedLayout />,
    children: [
      {
        index: true,
        element: createRBACRoute("/teacher/assignments", TeacherAssignmentsPage),
      },
      {
        path: "new",
        element: createRBACRoute("/teacher/assignments/new", CreateAssignment),
      },
      {
        path: "create",
        element: createRBACRoute("/teacher/assignments/create", CreateAssignment),
      },
      {
        path: ":assignmentId/edit",
        element: createRBACRoute("/teacher/assignments/:assignmentId/edit", CreateAssignment),
      },
      {
        path: ":assignmentId/submissions",
        element: createRBACRoute("/teacher/assignments/:assignmentId/submissions", AssignmentSubmissions),
      },
      {
        path: ":assignmentId/submissions/:submissionId",
        element: createRBACRoute("/teacher/assignments/:assignmentId/submissions/:submissionId", AssignmentSubmissions),
      },
    ],
  },
];
