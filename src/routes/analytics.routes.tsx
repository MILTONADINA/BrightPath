/**
 * Analytics and reporting routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { PlanGate } from "@/components/auth/PlanGate";

const Analytics = lazy(() => import("@/pages/Analytics"));
const AdvancedAnalytics = lazy(() => import("@/pages/AdvancedAnalytics"));
const AnalyticsDashboard = lazy(() => import("@/pages/analytics/AnalyticsDashboard"));
const AdvancedDashboard = lazy(() => import("@/pages/analytics/AdvancedDashboard"));
const StudentRankings = lazy(() => import("@/pages/analytics/StudentRankings"));
const ReportCardGenerator = lazy(() => import("@/pages/analytics/ReportCardGenerator"));

export const analyticsRoutes = (
  <>
    <Route path="/analytics" element={<Analytics />} />
    <Route path="/analytics/advanced" element={<PlanGate featureKey="advanced_analytics"><AdvancedAnalytics /></PlanGate>} />
    <Route path="/analytics/dashboard" element={<AnalyticsDashboard />} />
    <Route path="/analytics/advanced-dashboard" element={<PlanGate featureKey="advanced_analytics"><AdvancedDashboard /></PlanGate>} />
    <Route path="/analytics/rankings" element={<StudentRankings />} />
    <Route path="/analytics/report-cards" element={<PlanGate featureKey="report_cards"><ReportCardGenerator /></PlanGate>} />
  </>
);
