/**
 * FR-011: adapts the BFF principal to the `User` shape AuthContext consumers
 * already read (`user.id`, `user.email`). It is built ONLY from the
 * browser-safe principal projection and the email the user typed; it never
 * holds a provider token, and the context `session` is always null.
 */
import type { User } from "@supabase/supabase-js";
import type { WebSessionPrincipal } from "@/lib/api/auth/web-session";

let lastEmail: string | undefined;

/** Remembers the identifier typed at sign-in so the UI can greet the user. */
export function rememberSignInEmail(email: string | undefined): void {
  lastEmail = email;
}

export function principalToUser(principal: WebSessionPrincipal): User {
  return {
    id: principal.userId,
    email: lastEmail,
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
    created_at: "",
  } as User;
}
