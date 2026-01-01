import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const ParentHome = lazy(() => import("@/pages/parent/ParentHome"));
const ChildGrades = lazy(() => import("@/pages/parent/ChildGrades"));
const ChildAttendance = lazy(() => import("@/pages/parent/ChildAttendance"));
const ChildFees = lazy(() => import("@/pages/parent/ChildFees"));
const ChildAssignments = lazy(() => import("@/pages/parent/ChildAssignments"));
const ParentMessages = lazy(() => import("@/pages/parent/ParentMessages"));
const ParentProfile = lazy(() => import("@/pages/parent/ParentProfile"));
const ParentalConsent = lazy(
  () => import("@/pages/parent/ParentalConsentPage")
);
const ParentSubscriptionBilling = lazy(
  () => import("@/pages/ParentSubscriptionBilling")
);

export const parentRoutes = (
  <>
    <Route
      path="/parent/home"
      element={
        <RBACRoute path="/parent/home">
          <ParentHome />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/child-grades"
      element={
        <RBACRoute path="/parent/child-grades">
          <ChildGrades />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/child-attendance"
      element={
        <RBACRoute path="/parent/child-attendance">
          <ChildAttendance />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/child-fees"
      element={
        <RBACRoute path="/parent/child-fees">
          <ChildFees />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/child-assignments"
      element={
        <RBACRoute path="/parent/child-assignments">
          <ChildAssignments />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/messages"
      element={
        <RBACRoute path="/parent/messages">
          <ParentMessages />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/profile"
      element={
        <RBACRoute path="/parent/profile">
          <ParentProfile />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/consent"
      element={
        <RBACRoute path="/parent/consent">
          <ParentalConsent />
        </RBACRoute>
      }
    />
    <Route
      path="/parent/billing"
      element={
        <RBACRoute path="/parent/billing">
          <ParentSubscriptionBilling />
        </RBACRoute>
      }
    />
  </>
);
