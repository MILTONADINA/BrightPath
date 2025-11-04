/**
 * Public routes (no authentication required)
 */

import { Route } from "react-router-dom";
import { lazy } from "react";

const About = lazy(() => import("@/pages/About"));
const Privacy = lazy(() => import("@/pages/Privacy"));
const Terms = lazy(() => import("@/pages/Terms"));
const SecurityPage = lazy(() => import("@/pages/Security"));
const AcceptInvite = lazy(() => import("@/pages/AcceptInvite"));
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));
const SchoolAdminSignup = lazy(() => import("@/pages/SchoolAdminSignup"));
const ResumeSignup = lazy(() => import("@/pages/ResumeSignup"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const NotFound = lazy(() => import("@/pages/NotFound"));

export const publicRoutes = (
  <>
    <Route path="/about" element={<About />} />
    <Route path="/privacy" element={<Privacy />} />
    <Route path="/terms" element={<Terms />} />
    <Route path="/security-info" element={<SecurityPage />} />
    <Route path="/accept-invitation" element={<AcceptInvitation />} />
    <Route path="/accept-invite" element={<AcceptInvite />} />
    <Route path="/school-admin/signup" element={<SchoolAdminSignup />} />
    <Route path="/resume-signup" element={<ResumeSignup />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="*" element={<NotFound />} />
  </>
);
