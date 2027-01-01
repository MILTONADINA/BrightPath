/**
 * Feature 24 (BPA-LOCALE-POLICY) portal routes (FR-007). Gated like the other
 * settings routes: rbacRoute -> RBACRoute, whose '/settings' capability root
 * owns these paths. Client gating is presentation only; the backend admission
 * and capability guards decide every call (FR-005).
 */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const LocalePolicyPage = lazyWithRetry(
  () => import("@/pages/settings/locale-policy/LocalePolicyPage"),
  "LocalePolicyPage"
);
const SchoolVariantsPage = lazyWithRetry(
  () => import("@/pages/settings/locale-policy/SchoolVariantsPage"),
  "SchoolVariantsPage"
);
const LevelStructuresPage = lazyWithRetry(
  () => import("@/pages/settings/locale-policy/LevelStructuresPage"),
  "LevelStructuresPage"
);
const SubjectVersionsPage = lazyWithRetry(
  () => import("@/pages/settings/locale-policy/SubjectVersionsPage"),
  "SubjectVersionsPage"
);
const PrivacyRightsConsolePage = lazyWithRetry(
  () => import("@/pages/settings/locale-policy/PrivacyRightsConsolePage"),
  "PrivacyRightsConsolePage"
);
const SafeguardingDomainsPage = lazyWithRetry(
  () => import("@/pages/settings/locale-policy/SafeguardingDomainsPage"),
  "SafeguardingDomainsPage"
);

const LegalHoldsPage = lazyWithRetry(
  () => import("@/pages/settings/legal-holds/LegalHoldsPage"),
  "LegalHoldsPage"
);

export const LOCALE_POLICY_PATHS = {
  root: "/settings/locale-policy",
  levels: "/settings/locale-policy/level-structures",
  variants: "/settings/locale-policy/schema-variants",
  subjects: "/settings/locale-policy/subjects",
  privacyRights: "/settings/locale-policy/privacy-rights",
  safeguarding: "/settings/locale-policy/safeguarding",
  legalHolds: "/settings/locale-policy/legal-holds",
} as const;

export const localePolicyRoutes: RouteObject[] = [
  rbacRoute(LOCALE_POLICY_PATHS.root, LocalePolicyPage),
  rbacRoute(LOCALE_POLICY_PATHS.levels, LevelStructuresPage),
  rbacRoute(LOCALE_POLICY_PATHS.variants, SchoolVariantsPage),
  rbacRoute(LOCALE_POLICY_PATHS.subjects, SubjectVersionsPage),
  rbacRoute(LOCALE_POLICY_PATHS.privacyRights, PrivacyRightsConsolePage),
  rbacRoute(LOCALE_POLICY_PATHS.safeguarding, SafeguardingDomainsPage),
  rbacRoute(LOCALE_POLICY_PATHS.legalHolds, LegalHoldsPage),
];
