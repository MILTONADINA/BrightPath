import { supabase } from "@/lib/auth/supabase-client";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { getWebSessionStore } from "@/lib/auth/web-session/store";

/** User-safe copy for web-session outcomes other than success/invalid credentials. */
const WEB_SESSION_LOGIN_FAILURES = {
  throttled: "Too many sign-in attempts. Please wait a minute and try again.",
  unavailable: "Sign-in is temporarily unavailable. Please try again later.",
} as const;

/**
 * One email/password exchange. Resolves null on success, "invalid" when the
 * caller must show the identity-opaque failure (INV-SEC-020), or a user-safe
 * Error. In web-session mode (INV-SEC-028) the backend owns the provider
 * exchange and only the HttpOnly cookie plus the allowlisted principal come
 * back; legacy mode keeps the documented browser provider session.
 */
export async function passwordLogin(
  email: string,
  password: string,
): Promise<null | "invalid" | Error> {
  if (isBffWebSessionMode()) {
    const outcome = await getWebSessionStore().login(email, password);
    if (outcome === "signed-in") return null;
    if (outcome === "invalid") return "invalid";
    return new Error(WEB_SESSION_LOGIN_FAILURES[outcome]);
  }
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    // Provider detail is diagnostic data, not public copy.
    return error ? "invalid" : null;
  } catch {
    // Thrown SDK/transport failures carry the same identity-sensitive detail.
    return "invalid";
  }
}

/**
 * Web-session sign-out. Only a confirmed server revocation counts: the
 * HttpOnly cookie cannot be cleared from JavaScript, so success is never
 * reported while it may still authenticate (shared devices).
 */
export async function webSessionSignOut(): Promise<void> {
  if (!(await getWebSessionStore().logout())) {
    throw new Error(
      "Sign-out could not reach the server. Check your connection and try again.",
    );
  }
}
