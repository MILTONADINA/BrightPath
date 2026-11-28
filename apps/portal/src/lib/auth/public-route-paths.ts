/**
 * Routes an anonymous visitor uses before any session exists: the launcher,
 * sign-in, the emailed recovery/setup links, invitation acceptance and the
 * public information pages. On these routes a 401 is the expected answer for a
 * caller without a session, so for a visitor with no web-session principal it
 * must not purge, sign out or redirect (feature-05 FR-003 / US-05.3: the
 * recovery link must survive until the new password is submitted). A principal
 * that is revoked here is still purged (terminal-unauthorized-handler.ts).
 *
 * Deliberately NOT listed: onboarding, setup, /auth/mfa and /auth/callback.
 * They serve a signed-in (or mid-sign-in) principal, so a terminal 401 there
 * still ends the session view. Each entry is checked against the public route
 * table by src/tests/lib/auth/public-route-paths.test.tsx.
 */
export const PUBLIC_EXACT_PATHS: readonly string[] = Object.freeze([
  "/",
  "/auth",
  "/auth/recovery",
  "/auth/setup",
  "/reset-password",
  "/accept",
  "/accept-invitation",
  "/contact",
  "/privacy",
  "/terms",
  "/security-info",
  "/help",
  "/forbidden",
]);

/** Parameterised public routes, matched by their static prefix. */
export const PUBLIC_PREFIX_ROUTES: readonly { route: string; prefix: string }[] = Object.freeze([
  { route: "/accept-invitation/:token", prefix: "/accept-invitation/" },
  { route: "/verify-certificate/:hash", prefix: "/verify-certificate/" },
]);

/**
 * Pre-principal ceremony routes mounted outside both layouts
 * (`identityPublicRoutes` in src/routes/identity.routes.tsx). `/accept`
 * forwards the invitee to `/identity/accept` (US-21.3 / feature 96 O-96-3),
 * where the setup link is still unused: a 401 that an app-level read gives an
 * anonymous invitee there is the anonymous answer, and the invitee is never
 * navigated off the ceremony. Bound to the route table by the same test.
 */
export const PRE_PRINCIPAL_CEREMONY_PATHS: readonly string[] = Object.freeze([
  "/identity/accept",
]);

function normalise(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function isPublicRoutePath(pathname: string): boolean {
  const path = normalise(pathname);
  if (PUBLIC_EXACT_PATHS.includes(path)) return true;
  if (PRE_PRINCIPAL_CEREMONY_PATHS.includes(path)) return true;
  return PUBLIC_PREFIX_ROUTES.some(({ prefix }) => path.startsWith(prefix) && path.length > prefix.length);
}

/**
 * The public routes that carry a single-use sign-in, recovery, setup or
 * invitation link. A revoked session is still purged there, but the visitor is
 * not navigated away from a link they have not used yet.
 */
const CEREMONY_EXACT_PATHS: readonly string[] = Object.freeze([
  "/auth",
  "/auth/recovery",
  "/auth/setup",
  "/reset-password",
  "/accept",
  "/accept-invitation",
]);
const CEREMONY_PREFIX = "/accept-invitation/";

export function isCeremonyLinkPath(pathname: string): boolean {
  const path = normalise(pathname);
  if (CEREMONY_EXACT_PATHS.includes(path)) return true;
  if (PRE_PRINCIPAL_CEREMONY_PATHS.includes(path)) return true;
  return path.startsWith(CEREMONY_PREFIX) && path.length > CEREMONY_PREFIX.length;
}
