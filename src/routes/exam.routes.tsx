import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const ExamDashboard = lazy(() => import("@/pages/exam/ExamDashboard"));
const AssessmentsManager = lazy(
  () => import("@/pages/exam/AssessmentsManager")
);
const CompletenessCheck = lazy(() => import("@/pages/exam/CompletenessCheck"));
const ExamTimetable = lazy(() => import("@/pages/exam/ExamTimetable"));
const ExamReports = lazy(() => import("@/pages/exam/ExamReports"));
const GradePublishing = lazy(() => import("@/pages/exam/GradePublishing"));

export const examRoutes = (
  <>
    <Route
      path="/exam/dashboard"
      element={
        <RBACRoute path="/exam/dashboard">
          <ExamDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/exam/assessments-manager"
      element={
        <RBACRoute path="/exam/assessments-manager">
          <AssessmentsManager />
        </RBACRoute>
      }
    />
    <Route
      path="/exam/completeness"
      element={
        <RBACRoute path="/exam/completeness">
          <CompletenessCheck />
        </RBACRoute>
      }
    />
    <Route
      path="/exam/timetable"
      element={
        <RBACRoute path="/exam/timetable">
          <ExamTimetable />
        </RBACRoute>
      }
    />
    <Route
      path="/exam/reports"
      element={
        <RBACRoute path="/exam/reports">
          <ExamReports />
        </RBACRoute>
      }
    />
    <Route
      path="/exam/publish"
      element={
        <RBACRoute path="/exam/publish">
          <GradePublishing />
        </RBACRoute>
      }
    />
  </>
);
