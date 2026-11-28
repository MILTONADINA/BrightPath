import type { InternalAxiosRequestConfig } from "axios";
import { backendApi } from "@/lib/api/backendApi";
import {
  currentSignInGeneration,
  currentWebSessionPrincipal,
  onWebSessionChange,
  webSessionLogout,
  webSessionSignInSettled,
} from "@/lib/api/auth/web-session";
import { prodConsole } from "@/lib/production-logger";
import { isCeremonyLinkPath, isPublicRoutePath } from "@/lib/auth/public-route-paths";
import { isSentAsAnotherPrincipal, stampSentAs } from "@/lib/auth/sent-as-principal";

declare module "axios" {
  interface AxiosRequestConfig {
    /** Sign-ins that had replaced the session when this request was last SENT (first send, or its replay). */
    _signInGeneration?: number;
  }
}

type RetriedUnauthorizedError = {
  response?: { status?: number };
  config?: InternalAxiosRequestConfig;
};

let handledErrors = new WeakSet<object>();
let terminalCleanup: Promise<boolean> | null = null;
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

/**
 * A sign-in REPLACED the session after this request was sent: its 401 belongs to the replaced session (the
 * invitation rebind, feature 21 FR-019), so it must not purge or sign out the replacement. A sign-in that failed
 * replaced nothing: the answer is still a revocation of the session held (feature 42 FR-018). Unstamped: current.
 */
function isReplacedSessionAnswer(error: RetriedUnauthorizedError): boolean {
  const sent = error.config?._signInGeneration;
  return typeof sent === "number" && sent !== currentSignInGeneration();
}

/** Resolves false when abandoned because a sign-in replaced the session meanwhile (nothing of the new one ends). */
async function purgeRevokedSession(generation: number): Promise<boolean> {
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

  // A sign-in in flight decides: signing out under it would end the session it is creating.
  await webSessionSignInSettled();
  if (generation !== currentSignInGeneration()) {
    terminalCleanup = null;
    return false;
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
  return true;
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

// Stamp each request with the session it is sent on. A first send keeps its stamp until answered; the replay after a
// refresh re-enters with the same config (`_retry`) and is sent on the session current NOW, so it is stamped again:
// a 401 to the replay is that session's answer, never the replaced session's. Whom it is sent as is stamped once, at
// the first send: the transport refuses to replay it as another principal (lib/auth/sent-as-principal.ts).
backendApi.interceptors.request.use((requestConfig) => {
  if (requestConfig._retry === true) requestConfig._signInGeneration = currentSignInGeneration();
  else requestConfig._signInGeneration ??= currentSignInGeneration();
  stampSentAs(requestConfig);
  return requestConfig;
});

// Register after the transport's refresh interceptor. A retried 401 therefore
// means refresh/recovery was exhausted, while an ordinary expired token still
// gets its single transparent refresh attempt.
backendApi.interceptors.response.use(undefined, async (error: unknown) => {
  if (
    !isTerminalUnauthorized(error) || handledErrors.has(error) || isReplacedSessionAnswer(error)
    // The refused request was sent as another principal than the live holder: P's answer is not Q's revocation.
    || isSentAsAnotherPrincipal(error.config) || isAnonymousPublicAnswer()
  ) {
    return Promise.reject(error);
  }

  handledErrors.add(error);
  // While a sign-in is in flight nobody knows yet whether it replaces the session this answer came from.
  await webSessionSignInSettled();
  if (isReplacedSessionAnswer(error)) return Promise.reject(error);
  const cleanup = (terminalCleanup ??= purgeRevokedSession(currentSignInGeneration()));
  if (await cleanup) leaveForSignIn();

  // Cleanup failures never replace the caller-visible Axios rejection.
  return Promise.reject(error);
});
