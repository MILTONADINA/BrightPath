import { backendApi } from "@/lib/api/backendApi";
import { onWebSessionChange, webSessionLogout } from "@/lib/api/auth/web-session";
import { prodConsole } from "@/lib/production-logger";
import { isPublicRoutePath } from "@/lib/auth/public-route-paths";

type RetriedUnauthorizedError = {
  response?: { status?: number };
  config?: { _retry?: boolean };
};

let handledErrors = new WeakSet<object>();
let terminalCleanup: Promise<void> | null = null;
let resetOnNextSignIn = false;

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

/**
 * A public route's 401 is the anonymous answer, not a revocation: purging,
 * signing out (a session-bound call) or leaving for /auth would destroy a
 * recovery/setup link the visitor has not used yet.
 */
function isOnPublicRoute(): boolean {
  return typeof window !== "undefined" && isPublicRoutePath(window.location.pathname);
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
  if (typeof window !== "undefined" && window.location.pathname !== "/auth") {
    try {
      window.location.assign("/auth");
    } catch (error) {
      prodConsole.error("[BackendAPI] Failed to redirect revoked session:", error);
    }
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
  resetOnNextSignIn = false;
}

onWebSessionChange((event) => {
  if (event === "SIGNED_IN") noteSignedInAfterRevocation();
});

// Register after the transport's refresh interceptor. A retried 401 therefore
// means refresh/recovery was exhausted, while an ordinary expired token still
// gets its single transparent refresh attempt.
backendApi.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isTerminalUnauthorized(error) || handledErrors.has(error) || isOnPublicRoute()) {
    return Promise.reject(error);
  }

  handledErrors.add(error);
  terminalCleanup ??= purgeRevokedSession();
  await terminalCleanup;

  // Cleanup failures never replace the caller-visible Axios rejection.
  return Promise.reject(error);
});
