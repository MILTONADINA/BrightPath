import { backendApi } from "@/lib/api/backendApi";
import { supabase } from "@/lib/auth/supabase-client";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { getWebSessionStore } from "@/lib/auth/web-session/store";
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

  if (isBffWebSessionMode()) {
    // The server already refused this cookie; forget the in-memory principal.
    // The next login replaces the stale cookie (INV-SEC-028).
    getWebSessionStore().clear();
  } else {
    try {
      // A server-side device-session revocation applies to this browser
      // session, not every device on the account. Supabase resolves { error }.
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        prodConsole.error("[BackendAPI] Local revoked-session sign-out failed:", error);
      }
    } catch (error) {
      prodConsole.error("[BackendAPI] Local revoked-session sign-out failed:", error);
    }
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
function resetAfterSignIn(): void {
  if (!resetOnNextSignIn) return;
  handledErrors = new WeakSet<object>();
  terminalCleanup = null;
  resetOnNextSignIn = false;
}
if (isBffWebSessionMode()) {
  const store = getWebSessionStore();
  store.subscribe(() => {
    if (store.snapshot().status === "signed-in") resetAfterSignIn();
  });
} else {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") resetAfterSignIn();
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
