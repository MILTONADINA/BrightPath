import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const HODDashboard = lazy(() => import("@/pages/hod/HODDashboardNew"));
const DepartmentCourses = lazy(() => import("@/pages/hod/DepartmentCourses"));
const DepartmentGrades = lazy(() => import("@/pages/hod/DepartmentGrades"));
const DepartmentCommunications = lazy(() => import("@/pages/hod/DepartmentCommunications"));
const DepartmentDelegations = lazy(() => import("@/pages/hod/DepartmentDelegations"));
const DepartmentStaff = lazy(() => import("@/pages/hod/DepartmentStaff"));

export const hodRoutes = (
  <>
    <Route
      path="/hod/dashboard"
      element={
        <RBACRoute path="/hod/dashboard">
          <HODDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/hod/department-courses"
      element={
        <RBACRoute path="/hod/department-courses">
          <DepartmentCourses />
        </RBACRoute>
      }
    />
    <Route
      path="/hod/department-grades"
      element={
        <RBACRoute path="/hod/department-grades">
          <DepartmentGrades />
        </RBACRoute>
      }
    />
    <Route
      path="/hod/department-communications"
      element={
        <RBACRoute path="/hod/department-communications">
          <DepartmentCommunications />
        </RBACRoute>
      }
    />
    <Route
      path="/hod/delegations"
      element={
        <RBACRoute path="/hod/delegations">
          <DepartmentDelegations />
        </RBACRoute>
      }
    />
    <Route
      path="/hod/department-staff"
      element={
        <RBACRoute path="/hod/department-staff">
          <DepartmentStaff />
        </RBACRoute>
      }
    />
  </>
);
