import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const TeacherHome = lazy(() => import("@/pages/teacher/TeacherHome"));
const MyClasses = lazy(() => import("@/pages/teacher/MyClasses"));
const TeacherAttendance = lazy(
  () => import("@/pages/teacher/TeacherAttendance")
);
const TeacherAssessments = lazy(
  () => import("@/pages/teacher/TeacherAssessments")
);
const GradeEntry = lazy(() => import("@/pages/teacher/GradeEntry"));
const Materials = lazy(() => import("@/pages/teacher/Materials"));
const TeacherTimetable = lazy(() => import("@/pages/teacher/TeacherTimetable"));
const TeacherMessages = lazy(() => import("@/pages/teacher/TeacherMessages"));
const TeacherAnalytics = lazy(() => import("@/pages/teacher/TeacherAnalytics"));
const TeacherAssignmentsPage = lazy(
  () => import("@/pages/teacher/TeacherAssignmentsPage")
);
const CreateAssignment = lazy(() => import("@/pages/teacher/CreateAssignment"));
const AssignmentSubmissions = lazy(
  () => import("@/pages/teacher/AssignmentSubmissions")
);
const LMSDashboard = lazy(() => import("@/pages/teacher/LMSDashboard"));
const MarkAttendance = lazy(() => import("@/pages/MarkAttendance"));

export const teacherRoutes = (
  <>
    <Route
      path="/teacher/home"
      element={
        <RBACRoute path="/teacher/home">
          <TeacherHome />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/my-classes"
      element={
        <RBACRoute path="/teacher/my-classes">
          <MyClasses />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/attendance"
      element={
        <RBACRoute path="/teacher/attendance">
          <TeacherAttendance />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/assessments"
      element={
        <RBACRoute path="/teacher/assessments">
          <TeacherAssessments />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/grade-entry"
      element={
        <RBACRoute path="/teacher/grade-entry">
          <GradeEntry />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/materials"
      element={
        <RBACRoute path="/teacher/materials">
          <Materials />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/timetable"
      element={
        <RBACRoute path="/teacher/timetable">
          <TeacherTimetable />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/messages"
      element={
        <RBACRoute path="/teacher/messages">
          <TeacherMessages />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/analytics"
      element={
        <RBACRoute path="/teacher/analytics">
          <TeacherAnalytics />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/assignments"
      element={
        <RBACRoute path="/teacher/assignments">
          <TeacherAssignmentsPage />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/assignments/new"
      element={
        <RBACRoute path="/teacher/assignments/new">
          <CreateAssignment />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/assignments/:assignmentId/edit"
      element={
        <RBACRoute path="/teacher/assignments/:assignmentId/edit">
          <CreateAssignment />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/assignments/:assignmentId/submissions"
      element={
        <RBACRoute path="/teacher/assignments/:assignmentId/submissions">
          <AssignmentSubmissions />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/lms"
      element={
        <RBACRoute path="/teacher/lms">
          <LMSDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/mark-attendance"
      element={
        <RBACRoute path="/teacher/mark-attendance">
          <MarkAttendance />
        </RBACRoute>
      }
    />
  </>
);
