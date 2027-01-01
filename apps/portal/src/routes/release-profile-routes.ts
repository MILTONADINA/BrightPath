/// <reference types="vite/client" />
import { matchPath } from 'react-router-dom';
import { portalRoutingPathEnabled } from '@/release/enabled-screens';
/**
 * Feature 13 FR-003 (LB-06-F15, decision O-13-1): the version-controlled
 * release state of portal routes whose backend operations are absent from the
 * active release profile.
 *
 * The `/departments` admin CRUD maps to no list A row of
 * FIRST_SCHOOL_PORTAL_V1, so its route and every navigation entry to it are
 * absent from the release build. A development or test build keeps the
 * screen so it stays verifiable against the backend, which mirrors the
 * backend rule (`department-release-profile.helper.ts`): any other build mode,
 * including an unknown one, is treated as a release build.
 *
 * This is data under version control, not an environment switch: admitting a
 * route is an edit of this list together with the backend profile row.
 */
export const PORTAL_RELEASE_PROFILE_ID = "FIRST_SCHOOL_PORTAL_V1";

export type PortalRouteReleaseState = "ABSENT" | "ENABLED";

/**
 * Feature 21 FR-005 / X-01 (matrix row X-01): no guardian or learner journey
 * is in the first release profile. Every `/parent/*` screen is ABSENT in a
 * release build, so a route, a role label or a client flag can never open one;
 * development and test builds keep them to stay verifiable against the
 * backend. `/parent/child-grades` is listed here AND unmounted in
 * `parent.routes.tsx`: feature-01 FR-014 says no guardian sees publication
 * through BrightPath in the first profile, whatever the build.
 *
 * Same rule for the learner (matrix rows S-01/S-02, "Ordered build plan" step 8):
 * Q-07 (2026-11-24) left the learner self-access requirement open, so no learner
 * route is in FIRST_SCHOOL_PORTAL_V1 either. The seed's learner principal is
 * local-staging TEST DATA, and every `/student/*` screen is ABSENT in a release
 * build; `/student/grades` additionally stays out until Q-06 settles the
 * publication audience, like the guardian's child-grades screen.
 *
 * Features 44-50 (alumni): feature 50 Assumptions, "Alumni is entirely outside
 * the first-school profile: no alumni row is in list A of
 * FIRST_SCHOOL_PORTAL_V1, `/admin/alumni` and `/support/alumni` are portal
 * routes (ROUTE_CLASSIFICATION) that must be absent or denied in the V1
 * build"; features 44-48 "Release gating": an unadmitted operation "has no
 * routable success path, navigation entry, job or deep link". Every mounted
 * alumni screen is therefore ABSENT in a release build, so the `admin` and
 * `school_admin` labels' `/alumni` route-table entries can no longer open one.
 */
export const PORTAL_RELEASE_PROFILE_ROUTES: Readonly<
  Record<string, PortalRouteReleaseState>
> = Object.freeze({
  "/departments": "ABSENT",
  "/parent/home": "ABSENT",
  "/parent/dashboard": "ABSENT",
  "/parent/child-grades": "ABSENT",
  "/parent/child-attendance": "ABSENT",
  "/parent/child-fees": "ABSENT",
  "/parent/messages": "ABSENT",
  "/parent/profile": "ABSENT",
  "/parent/consent": "ABSENT",
  "/parent/links": "ABSENT",
  "/student/home": "ABSENT",
  "/student/grades": "ABSENT",
  "/student/attendance": "ABSENT",
  "/student/timetable": "ABSENT",
  "/student/materials": "ABSENT",
  "/student/fees": "ABSENT",
  "/student/announcements": "ABSENT",
  "/student/thesis": "ABSENT",
  "/student/counseling": "ABSENT",
  "/student/stats": "ABSENT",
  "/student/subject-options": "ABSENT",
  "/student/guardians": "ABSENT",
  "/student/disciplinary": "ABSENT",
  "/student/services": "ABSENT",
  "/student/assignments": "ABSENT",
  "/student/assignments/:assignmentId": "ABSENT",
  "/student/lms/quizzes/:quizId": "ABSENT",
  "/student/lms/materials/:materialId/transcript": "ABSENT",
  "/alumni": "ABSENT",
  "/alumni/dashboard": "ABSENT",
  "/alumni/donations": "ABSENT",
  "/alumni/directory": "ABSENT",
  "/alumni/mentorship/review": "ABSENT",
  "/alumni/mentorship/relationships/:id": "ABSENT",
  "/alumni/mentorship/programme-report": "ABSENT",
  "/alumni/success-stories": "ABSENT",
  "/alumni/outcomes/employment": "ABSENT",
  "/alumni/outcomes/geography": "ABSENT",
  "/alumni/journeys": "ABSENT",
  "/alumni/outcomes/receipts/enter": "ABSENT",
  "/alumni/outcomes/receipts/verify": "ABSENT",
  "/alumni/international": "ABSENT",
  "/admin/alumni": "ABSENT",
  // Feature 10 FR-009 (LB-06-F15): no counseling operation is in
  // FIRST_SCHOOL_PORTAL_V1 (profile section 2), so neither counseling route
  // family, nor the code behind it, is in a release bundle
  // (`counselor.routes.tsx`, `counseling-bundle.FR-009.test.ts`).
  "/counselor/dashboard": "ABSENT",
  "/counselor/sessions": "ABSENT",
  "/counselor/welfare": "ABSENT",
  "/portal/counseling/referrals/new": "ABSENT",
  "/portal/counseling/referrals/mine": "ABSENT",
  "/portal/counseling/cases/:caseId": "ABSENT",
  "/portal/counseling/disclosures/received": "ABSENT",
});

const NON_RELEASE_BUILD_MODES: ReadonlySet<string> = new Set([
  "development",
  "test",
]);

/** True only for an explicit development or test build; anything else is a release build. */
export function isNonReleaseBuildMode(mode: string = currentBuildMode()): boolean {
  return NON_RELEASE_BUILD_MODES.has(mode);
}

/** The Vite build mode of this bundle (`production` for a release build). */
export function currentBuildMode(): string {
  return import.meta.env.MODE;
}

/**
 * Release builds refuse unlisted paths. The legacy ABSENT export above is
 * compatibility documentation only; the enabled-screen projection is canonical.
 */
export function portalRouteInBuild(
  path: string,
  mode: string = currentBuildMode(),
  profile?: Readonly<Record<string, PortalRouteReleaseState>>,
): boolean {
  if (isNonReleaseBuildMode(mode)) return true;
  if (profile && profile[path] !== 'ENABLED') return false;
  return portalRoutingPathEnabled(path);
}

/** Every screen path of a route table, nested paths joined; wildcard routes name no screen. */
export function routePaths<T extends { path?: string; children?: T[] }>(
  routes: readonly T[],
  parentPath = '',
): string[] {
  return routes.flatMap((route) => {
    const path = route.path?.startsWith('/') ? route.path
      : [parentPath, route.path].filter(Boolean).join('/').replace(/^\/*/, '/').replace(/\/{2,}/g, '/');
    const own = route.path && !path.includes('*') ? [path] : [];
    return [...own, ...routePaths(route.children ?? [], path)];
  });
}

/**
 * Feature 13, the portal answer for a path the build does not serve: true when
 * `pathname` names a screen that needs a session and is not on the ABSENT list,
 * so a signed-out visitor is sent to sign-in. An ABSENT screen and a path that
 * names no screen answer not-found to everyone.
 */
export function closedPathNeedsSession(pathname: string, sessionPaths: readonly string[]): boolean {
  const names = (path: string) => matchPath({ path, end: true }, pathname) !== null;
  const absent = Object.entries(PORTAL_RELEASE_PROFILE_ROUTES)
    .some(([path, state]) => state === 'ABSENT' && names(path));
  return !absent && sessionPaths.some(names);
}

/** The route objects of `routes` whose path is part of this build. */
export function routesInBuild<T extends { path?: string; index?: boolean; children?: T[] }>(
  routes: readonly T[],
  mode: string = currentBuildMode(),
  profile?: Readonly<Record<string, PortalRouteReleaseState>>,
  parentPath = '',
): T[] {
  if (isNonReleaseBuildMode(mode)) return [...routes];
  return routes.flatMap((route) => {
    const path = route.path?.startsWith('/') ? route.path
      : [parentPath, route.path].filter(Boolean).join('/');
    const children = route.children
      ? routesInBuild(route.children, mode, profile, path) : undefined;
    const enabled = portalRouteInBuild(path || '/', mode, profile);
    // Preserve a layout only for admitted children; never preserve an unlisted index.
    if (!enabled && (route.index || !children?.length)) return [];
    return [{ ...route, ...(children ? { children } : {}) }];
  });
}
