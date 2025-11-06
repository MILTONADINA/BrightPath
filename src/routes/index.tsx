/**
 * Main routing configuration
 * Delegates to sub-routers for better organization
 */

import { Routes, Route } from "react-router-dom";
import { Suspense } from "react";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";

// Public routes
import Index from "@/pages/Index";
import Auth from "@/pages/Auth";
import NotFound from "@/pages/NotFound";
import Forbidden from "@/pages/Forbidden";
import { publicRoutes } from "./public.routes";

// Protected route modules
import { dashboardRoutes } from "./dashboard.routes";
import { adminRoutes } from "./admin.routes";
import { onboardingRoutes } from "./onboarding.routes";
import { settingsRoutes } from "./settings.routes";
import { financeRoutes } from "./finance.routes";
import { analyticsRoutes } from "./analytics.routes";
import { communicationRoutes } from "./communication.routes";
import { platformRoutes } from "./platform.routes";
import { securityRoutes } from "./security.routes";
import { ownerRoutes } from "./owner.routes";
import { teacherRoutes } from "./teacher.routes";
import { hodRoutes } from "./hod.routes";
import { examRoutes } from "./exam.routes";
import { principalRoutes } from "./principal.routes";
import { parentRoutes } from "./parent.routes";
import { studentRoutes } from "./student.routes";

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" text="Loading..." className="min-h-screen" />}>
      <Routes>
        {/* Public Routes - must come first */}
        <Route path="/" element={<Index />} />
        <Route path="/auth" element={<Auth />} />
        {publicRoutes}

        {/* Protected Routes with Role-Based Layout */}
        <Route element={<ErrorBoundary><ProtectedRoute /></ErrorBoundary>}>
          <Route element={<ErrorBoundary><RoleBasedLayout /></ErrorBoundary>}>
            {dashboardRoutes}
            {adminRoutes}
            {principalRoutes}
            {teacherRoutes}
            {hodRoutes}
            {examRoutes}
            {parentRoutes}
            {studentRoutes}
            {onboardingRoutes}
            {settingsRoutes}
            {financeRoutes}
            {analyticsRoutes}
            {communicationRoutes}
            {securityRoutes}
            {ownerRoutes}
          </Route>
        </Route>

        {/* Platform Routes (Vendor/Owner only) */}
        {platformRoutes}

        {/* Error Routes */}
        <Route path="/404" element={<NotFound />} />
        <Route path="/403" element={<Forbidden />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
