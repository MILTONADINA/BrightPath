/**
 * Settings and preferences routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import Profile from "@/pages/Profile";

const MFASettings = lazy(() => import("@/pages/MFASettings"));
const MessagingPreferences = lazy(() => import("@/pages/MessagingPreferences"));
const LocaleSettings = lazy(() => import("@/pages/LocaleSettings"));
const AccessibilitySettings = lazy(
  () => import("@/pages/AccessibilitySettings")
);
const AdmissionNumberSettings = lazy(
  () => import("@/pages/settings/AdmissionNumberSettings")
);
const ContractOverrides = lazy(
  () => import("@/pages/settings/ContractOverrides")
);
const SubscriptionSettings = lazy(
  () => import("@/pages/settings/SubscriptionSettings")
);
const AISettings = lazy(() => import("@/pages/settings/AISettings"));
const SessionManagement = lazy(
  () => import("@/pages/settings/SessionManagement")
);

export const settingsRoutes = (
  <>
    <Route path="/profile" element={<Profile />} />
    <Route path="/settings/mfa" element={<MFASettings />} />
    <Route path="/settings/messaging" element={<MessagingPreferences />} />
    <Route path="/settings/locale" element={<LocaleSettings />} />
    <Route path="/settings/accessibility" element={<AccessibilitySettings />} />
    <Route
      path="/settings/admission-numbers"
      element={<AdmissionNumberSettings />}
    />
    <Route
      path="/settings/contract-overrides"
      element={<ContractOverrides />}
    />
    <Route path="/settings/subscription" element={<SubscriptionSettings />} />
    <Route path="/settings/ai" element={<AISettings />} />
    <Route path="/settings/sessions" element={<SessionManagement />} />
  </>
);
