/**
 * Feature 21 identity routes (FR-007). Admin screens are RBAC routes whose
 * client guard is presentation only; the backend authorizes every call.
 * Self-scoped screens (contexts, account) use the universal authenticated
 * layout because the backend scopes them to the caller. The guardian/payer
 * self-view is out of scope (O-21-3, LB-08).
 * No navigation entries are added: discovery follows the release profile
 * (FR-005).
 */
import { Suspense, type ElementType } from "react";
import { RouteObject } from "react-router-dom";
import { rbacRoute, RoleBasedLayout } from "./route-helpers";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

const IdentityInvitationsPage = lazyWithRetry(
  () => import("@/pages/identity/IdentityInvitationsPage"),
  "IdentityInvitationsPage",
);
const AdministratorInvitationPage = lazyWithRetry(
  () => import("@/pages/identity/AdministratorInvitationPage"),
  "AdministratorInvitationPage",
);
const PlanCataloguePage = lazyWithRetry(
  () => import("@/pages/platform/plan-catalogue/PlanCataloguePage"),
  "PlanCataloguePage",
);
const IdentityContextsPage = lazyWithRetry(
  () => import("@/pages/identity/IdentityContextsPage"),
  "IdentityContextsPage",
);
const IdentityAccountPage = lazyWithRetry(
  () => import("@/pages/identity/IdentityAccountPage"),
  "IdentityAccountPage",
);
const IdentityAcceptInvitationPage = lazyWithRetry(
  () => import("@/pages/identity/IdentityAcceptInvitationPage"),
  "IdentityAcceptInvitationPage",
);
const LearnerRelationshipsPage = lazyWithRetry(
  () => import("@/pages/identity/LearnerRelationshipsPage"),
  "LearnerRelationshipsPage",
);

function suspended(Page: ElementType) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Page />
    </Suspense>
  );
}

const selfScopedRoute = (path: string, Page: ElementType): RouteObject => ({
  path,
  element: <RoleBasedLayout />,
  children: [{ index: true, element: suspended(Page) }],
});

export const identityRoutes: RouteObject[] = [
  rbacRoute("/platform-admin/administrator-invitations", AdministratorInvitationPage),
  rbacRoute("/platform-admin/plan-catalogue", PlanCataloguePage),
  rbacRoute("/identity/invitations", IdentityInvitationsPage),
  rbacRoute("/learners/:learnerId/relationships", LearnerRelationshipsPage),
  selfScopedRoute("/identity/contexts", IdentityContextsPage),
  selfScopedRoute("/identity/account", IdentityAccountPage),
];

/**
 * US-21.3 / feature 96 O-96-3: the acceptance ceremony is pre-principal (the
 * setup link creates the invitee's subject, then signs in through the BFF,
 * ADR-005), so it is mounted OUTSIDE the protected tree. It reads no data
 * until the invitee acts; the backend refuses every wrong-account, expired or
 * replayed acceptance generically (FR-026). It has no layout.
 */
export const identityPublicRoutes: RouteObject[] = [
  { path: "/identity/accept", element: suspended(IdentityAcceptInvitationPage) },
];
