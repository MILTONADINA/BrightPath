/**
 * Owner/Network Routes
 * Routes for school network owners
 */

import { lazy } from "react";
import { Route } from "react-router-dom";
import { RBACRoute } from "@/components/RBACRoute";

const OwnerDashboard = lazy(() => import("@/pages/owner/OwnerDashboard"));
const SchoolsDirectory = lazy(() => import("@/pages/owner/SchoolsDirectory"));
const AssignPrincipals = lazy(() => import("@/pages/owner/AssignPrincipals"));
const TransferRequests = lazy(() => import("@/pages/owner/TransferRequests"));
const OrganizationBilling = lazy(() => import("@/pages/owner/OrganizationBilling"));
const OrganizationSettings = lazy(() => import("@/pages/owner/OrganizationSettings"));
const NetworkAnalytics = lazy(() => import("@/pages/owner/NetworkAnalytics"));
const OwnerPolicies = lazy(() => import("@/pages/OwnerPolicies"));
const NetworkInstitutions = lazy(() => import("@/pages/owner/NetworkInstitutions"));

export const ownerRoutes = (
  <>
    <Route
      path="/owner"
      element={
        <RBACRoute path="/owner">
          <OwnerDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/dashboard"
      element={
        <RBACRoute path="/owner/dashboard">
          <OwnerDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/schools"
      element={
        <RBACRoute path="/owner/schools">
          <SchoolsDirectory />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/assign-principals"
      element={
        <RBACRoute path="/owner/assign-principals">
          <AssignPrincipals />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/transfer-requests"
      element={
        <RBACRoute path="/owner/transfer-requests">
          <TransferRequests />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/billing"
      element={
        <RBACRoute path="/owner/billing">
          <OrganizationBilling />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/settings"
      element={
        <RBACRoute path="/owner/settings">
          <OrganizationSettings />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/analytics"
      element={
        <RBACRoute path="/owner/analytics">
          <NetworkAnalytics />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/policies"
      element={
        <RBACRoute path="/owner/policies">
          <OwnerPolicies />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/network"
      element={
        <RBACRoute path="/owner/network">
          <NetworkInstitutions />
        </RBACRoute>
      }
    />
  </>
);
