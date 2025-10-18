/**
 * Owner/Network Routes
 * Routes for school network owners
 */

import { lazy } from "react";
import { Route } from "react-router-dom";
import { RBACRoute } from "@/components/RBACRoute";

const OwnerDashboard = lazy(() => import("@/pages/owner/OwnerDashboard"));

export const ownerRoutes = (
  <>
    <Route
      path="/owner/dashboard"
      element={
        <RBACRoute path="/owner/dashboard">
          <OwnerDashboard />
        </RBACRoute>
      }
    />
  </>
);
