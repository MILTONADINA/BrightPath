/**
 * Security and audit routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";

const SecurityDashboard = lazy(() => import("@/pages/SecurityDashboard"));
const SecurityDashboardPage = lazy(() => import("@/pages/security/SecurityDashboard"));
const TwoFactorSetup = lazy(() => import("@/pages/security/TwoFactorSetup"));
const AuditLogs = lazy(() => import("@/pages/security/AuditLogs"));

export const securityRoutes = (
  <>
    <Route path="/security" element={<SecurityDashboard />} />
    <Route path="/security/dashboard" element={<SecurityDashboardPage />} />
    <Route path="/security/2fa" element={<TwoFactorSetup />} />
    <Route path="/security/audit" element={<AuditLogs />} />
  </>
);
