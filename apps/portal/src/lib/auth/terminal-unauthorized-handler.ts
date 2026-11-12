import { backendApi } from "@/lib/api/backendApi";
import { supabase } from "@/lib/auth/supabase-client"; // transitional path only
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";
import { prodConsole } from "@/lib/production-logger";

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

function isTerminalUnauthorized(
  error: unknown,
): error is RetriedUnauthorizedError & object {
  if (!isObject(error)) return false;
  const candidate = error as RetriedUnauthorizedError;
  return (
    candidate.response?.status === 401 && candidate.config?._retry === true
  );
}

async function signOutTransitionalProviderSession(): Promise<void> {
  try {
    // A server-side device-session revocation applies to this browser session,
    // not every device on the account. Supabase resolves with { error }.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      prodConsole.error("[BackendAPI] Local revoked-session sign-out failed:", error);
    }
  } catch (error) {
    prodConsole.error("[BackendAPI] Local revoked-session sign-out failed:", error);
  }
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

  // FR-005: in BFF mode the server already refused the cookie session and
  // there is no provider session in the browser to sign out of.
  if (!isBffSessionMode()) await signOutTransitionalProviderSession();

  resetOnNextSignIn = true;
  if (typeof window !== "undefined" && window.location.pathname !== "/auth") {
    try {
      window.location.assign("/auth");
    } catch (error) {
      prodConsole.error("[BackendAPI] Failed to redirect revoked session:", error);
    }
  }
}

/**
 * A hard redirect normally reloads this module. Reset explicitly after a later
 * real sign-in as well, so SPA/test environments can handle another revocation.
 * BFF mode calls this from its sign-in path (FR-005); the transitional path
 * listens to provider auth events.
 */
export function noteSignedInAfterRevocation(): void {
  if (!resetOnNextSignIn) return;
  handledErrors = new WeakSet<object>();
  terminalCleanup = null;
  resetOnNextSignIn = false;
}

if (!isBffSessionMode()) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") noteSignedInAfterRevocation();
  });
}

// Register after the transport's refresh interceptor. A retried 401 therefore
// means refresh/recovery was exhausted, while an ordinary expired token still
// gets its single transparent refresh attempt.
backendApi.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isTerminalUnauthorized(error) || handledErrors.has(error)) {
    return Promise.reject(error);
  }

  handledErrors.add(error);
  terminalCleanup ??= purgeRevokedSession();
  await terminalCleanup;

  // Cleanup failures never replace the caller-visible Axios rejection.
  return Promise.reject(error);
});
