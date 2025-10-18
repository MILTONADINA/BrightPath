/**
 * Owner/Network Routes
 * Routes for school network owners
 */

import { lazy } from "react";
import { Route } from "react-router-dom";
import { RBACRoute } from "@/components/RBACRoute";

const OwnerDashboard = lazy(() => import("@/pages/owner/OwnerDashboard"));
const OwnerConsole = lazy(() => import("@/pages/OwnerConsole"));
const OwnerBilling = lazy(() => import("@/pages/owner/OwnerBilling"));
const NetworkInstitutions = lazy(() => import("@/pages/owner/NetworkInstitutions"));

export const ownerRoutes = (
  <>
    <Route
      path="/owner"
      element={
        <RBACRoute path="/owner">
          <OwnerConsole />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/console"
      element={
        <RBACRoute path="/owner/console">
          <OwnerConsole />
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
      path="/owner/billing"
      element={
        <RBACRoute path="/owner/billing">
          <OwnerBilling />
        </RBACRoute>
      }
    />
    <Route
      path="/owner/institutions"
      element={
        <RBACRoute path="/owner/institutions">
          <NetworkInstitutions />
        </RBACRoute>
      }
    />
  </>
);
