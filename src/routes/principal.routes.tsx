import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const PrincipalDashboard = lazy(() => import("@/pages/principal/PrincipalDashboard"));
const Approvals = lazy(() => import("@/pages/principal/Approvals"));
const GradeRelease = lazy(() => import("@/pages/principal/GradeRelease"));
const Broadcast = lazy(() => import("@/pages/principal/Broadcast"));
const PrincipalReports = lazy(() => import("@/pages/principal/PrincipalReports"));
const HODAuditTool = lazy(() => import("@/pages/principal/HODAuditTool"));

export const principalRoutes = (
  <>
    <Route
      path="/principal/dashboard"
      element={
        <RBACRoute path="/principal/dashboard">
          <PrincipalDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/principal/approvals"
      element={
        <RBACRoute path="/principal/approvals">
          <Approvals />
        </RBACRoute>
      }
    />
    <Route
      path="/principal/grade-release"
      element={
        <RBACRoute path="/principal/grade-release">
          <GradeRelease />
        </RBACRoute>
      }
    />
    <Route
      path="/principal/broadcast"
      element={
        <RBACRoute path="/principal/broadcast">
          <Broadcast />
        </RBACRoute>
      }
    />
    <Route
      path="/principal/reports"
      element={
        <RBACRoute path="/principal/reports">
          <PrincipalReports />
        </RBACRoute>
      }
    />
    <Route
      path="/principal/hod-audit"
      element={
        <RBACRoute path="/principal/hod-audit">
          <HODAuditTool />
        </RBACRoute>
      }
    />
  </>
);
