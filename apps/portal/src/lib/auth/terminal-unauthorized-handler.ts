import { backendApi } from "@/lib/api/backendApi";
import {
  currentWebSessionPrincipal,
  onWebSessionChange,
  webSessionLogout,
} from "@/lib/api/auth/web-session";
import { prodConsole } from "@/lib/production-logger";
import { isCeremonyLinkPath, isPublicRoutePath } from "@/lib/auth/public-route-paths";

type RetriedUnauthorizedError = {
  response?: { status?: number };
  config?: { _retry?: boolean };
};

let handledErrors = new WeakSet<object>();
let terminalCleanup: Promise<void> | null = null;
let resetOnNextSignIn = false;
let redirected = false;
// A principal this tab has held and not yet purged. The refresh that turns a
// revoked session into a terminal 401 has already cleared the live principal,
// so this latch is what tells a revocation from a truly anonymous visitor.
let principalSeen = currentWebSessionPrincipal() !== null;

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function currentPath(): string | null {
  return typeof window === "undefined" ? null : window.location.pathname;
}

/**
 * For a truly anonymous visitor a public route's 401 is the anonymous answer,
 * not a revocation: purging, signing out or leaving for /auth would destroy a
 * recovery/setup link they have not used yet (feature-05 FR-003 / US-05.3).
 * Once a principal exists it is a revocation, and the local purge runs on
 * every route (feature 42 FR-018; UX_SPEC "Unauthorized/revoked").
 */
function isAnonymousPublicAnswer(): boolean {
  const path = currentPath();
  return path !== null && isPublicRoutePath(path) && !principalSeen
    && currentWebSessionPrincipal() === null;
}

function isTerminalUnauthorized(
  error: unknown,
): error is RetriedUnauthorizedError & object {
  if (!isObject(error)) return false;
  const candidate = error as RetriedUnauthorizedError;
  return (
    candidate.response?.status === 401 && candidate.config?._retry === true
  );
}

async function purgeRevokedSession(): Promise<void> {
  try {
    // Dynamic import avoids auth-helpers -> backendApi -> this interceptor
    // becoming a static initialization cycle.
    const { flushClientSessionData } = await import("@/contexts/auth-helpers");
    await flushClientSessionData();
  } catch (error) {
    prodConsole.error(
      "[BackendAPI] Failed to purge revoked-session client data:",
      error,
    );
  }

  try {
    // FR-011: revoke THIS portal session through the BFF (clears the cookie
    // and the in-memory CSRF value); other devices are unaffected.
    await webSessionLogout();
  } catch (error) {
    prodConsole.error("[BackendAPI] Local revoked-session sign-out failed:", error);
  }

  resetOnNextSignIn = true;
  principalSeen = false;
}

/** Leave for /auth once, but never off an unused recovery, setup or invitation link. */
function leaveForSignIn(): void {
  const path = currentPath();
  if (redirected || path === null || path === "/auth" || isCeremonyLinkPath(path)) return;
  redirected = true;
  try {
    window.location.assign("/auth");
  } catch (error) {
    prodConsole.error("[BackendAPI] Failed to redirect revoked session:", error);
  }
}

// A hard redirect normally reloads this module. Reset explicitly after a later
// real sign-in as well, so SPA/test environments can handle another revocation.
/**
 * Reset after a later real sign-in (feature 82 FR-005 callers invoke this
 * from their sign-in path; the web-session listener below also calls it).
 */
export function noteSignedInAfterRevocation(): void {
  if (!resetOnNextSignIn) return;
  handledErrors = new WeakSet<object>();
  terminalCleanup = null;
  redirected = false;
  resetOnNextSignIn = false;
}

onWebSessionChange((event, principal) => {
  if (principal) principalSeen = true;
  if (event === "SIGNED_IN") noteSignedInAfterRevocation();
});

// Register after the transport's refresh interceptor. A retried 401 therefore
// means refresh/recovery was exhausted, while an ordinary expired token still
// gets its single transparent refresh attempt.
backendApi.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isTerminalUnauthorized(error) || handledErrors.has(error) || isAnonymousPublicAnswer()) {
    return Promise.reject(error);
  }

  handledErrors.add(error);
  terminalCleanup ??= purgeRevokedSession();
  await terminalCleanup;
  leaveForSignIn();

  // Cleanup failures never replace the caller-visible Axios rejection.
  return Promise.reject(error);
});
