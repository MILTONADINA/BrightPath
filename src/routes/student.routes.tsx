import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const StudentHome = lazy(() => import("@/pages/student/StudentHome"));
const StudentGrades = lazy(() => import("@/pages/student/StudentGrades"));
const StudentAttendance = lazy(
  () => import("@/pages/student/StudentAttendance")
);
const StudentTimetable = lazy(() => import("@/pages/student/StudentTimetable"));
const StudentMaterials = lazy(() => import("@/pages/student/StudentMaterials"));
const StudentFees = lazy(() => import("@/pages/student/StudentFees"));
const StudentAnnouncements = lazy(
  () => import("@/pages/student/StudentAnnouncements")
);
const StudentAssignments = lazy(
  () => import("@/pages/student/StudentAssignments")
);
const StudentAssignmentDetail = lazy(
  () => import("@/pages/student/StudentAssignmentDetail")
);
const StudentLibrary = lazy(() => import("@/pages/student/StudentLibrary"));

export const studentRoutes = (
  <>
    <Route
      path="/student/home"
      element={
        <RBACRoute path="/student/home">
          <StudentHome />
        </RBACRoute>
      }
    />
    <Route
      path="/student/grades"
      element={
        <RBACRoute path="/student/grades">
          <StudentGrades />
        </RBACRoute>
      }
    />
    <Route
      path="/student/attendance"
      element={
        <RBACRoute path="/student/attendance">
          <StudentAttendance />
        </RBACRoute>
      }
    />
    <Route
      path="/student/timetable"
      element={
        <RBACRoute path="/student/timetable">
          <StudentTimetable />
        </RBACRoute>
      }
    />
    <Route
      path="/student/materials"
      element={
        <RBACRoute path="/student/materials">
          <StudentMaterials />
        </RBACRoute>
      }
    />
    <Route
      path="/student/fees"
      element={
        <RBACRoute path="/student/fees">
          <StudentFees />
        </RBACRoute>
      }
    />
    <Route
      path="/student/announcements"
      element={
        <RBACRoute path="/student/announcements">
          <StudentAnnouncements />
        </RBACRoute>
      }
    />
    <Route
      path="/student/assignments"
      element={
        <RBACRoute path="/student/assignments">
          <StudentAssignments />
        </RBACRoute>
      }
    />
    <Route
      path="/student/assignments/:assignmentId"
      element={
        <RBACRoute path="/student/assignments/:assignmentId">
          <StudentAssignmentDetail />
        </RBACRoute>
      }
    />
    <Route
      path="/student/library"
      element={
        <RBACRoute path="/student/library">
          <StudentLibrary />
        </RBACRoute>
      }
    />
  </>
);
