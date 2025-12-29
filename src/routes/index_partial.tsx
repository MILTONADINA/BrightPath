import { Suspense, lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/ProtectedRoute";
import PublicPageLayout from "@/components/layouts/PublicPageLayout";
import { LoadingSpinner } from "@/components/ui/loading";

// Public pages
const Index = lazy(() => import("@/pages/Index"));
const Auth = lazy(() => import("@/pages/Auth"));
const AuthCallback = lazy(() => import("@/pages/AuthCallback"));
const SetupRequired = lazy(() => import("@/pages/SetupRequired"));
// ... rest of imports remain the same

export const router = createBrowserRouter([
  // ... existing routes

  // OAuth Callback Route (BLOCKER-002 FIX)
  {
    path: "/auth/callback",
    element: (
      <PublicPageLayout>
        <Suspense fallback={<LoadingSpinner />}>
          <AuthCallback />
        </Suspense>
      </PublicPageLayout>
    ),
  },

  // Setup Required Page (CRITICAL-003 FIX)
  {
    path: "/setup-required",
    element: (
      <PublicPageLayout>
        <Suspense fallback={<LoadingSpinner />}>
          <SetupRequired />
        </Suspense>
      </PublicPageLayout>
    ),
  },

  // ... rest of existing routes
]);
