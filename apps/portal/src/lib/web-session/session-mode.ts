/**
 * Feature 42 (FR-002, FR-007, ADR-005 dual-stack rollout): which session
 * authority the portal uses.
 *
 * - `bff`: the only conforming mode. The browser holds the opaque HttpOnly
 *   `__Host-bp_session` cookie plus the session-bound CSRF proof; it never
 *   calls provider Auth and never stores a provider token.
 * - `legacy`: the transitional persisted Supabase browser session. It is a
 *   documented non-conformance and release blocker, so it is reachable ONLY in
 *   a non-production build (rollout step 4 switches a non-production portal to
 *   BFF; step 6 removes this mode).
 * - `unavailable`: the explicit auth-unavailable state. A production build
 *   that is not in BFF mode, an explicit `off`, or any unrecognised value lands
 *   here. The localStorage Supabase session is never a production fallback.
 *
 * Selected by `VITE_PORTAL_SESSION_MODE` (`bff` | `legacy` | `off`). Unset in
 * a non-production build keeps the transitional `legacy` mode so existing
 * development flows keep working until rollout step 6.
 */
export type PortalSessionMode = "bff" | "legacy" | "unavailable";

export interface SessionModeEnv {
  /** Raw `VITE_PORTAL_SESSION_MODE`. */
  mode?: string;
  /** `import.meta.env.PROD`. */
  production: boolean;
}

/** Pure resolver; deny by default. */
export function resolvePortalSessionMode(env: SessionModeEnv): PortalSessionMode {
  const raw = (env.mode ?? "").trim().toLowerCase();
  if (raw === "bff") return "bff";
  if (raw === "off") return "unavailable";
  if (env.production) return "unavailable";
  // `legacy` is the canonical non-production opt-in. `supabase-direct-transitional`
  // is the same opt-in under the name the portal test build already sets
  // (vitest.config.ts, FR-005); it never selects a provider session in production.
  if (raw === "" || raw === "legacy" || raw === "supabase-direct-transitional") return "legacy";
  return "unavailable";
}

function readEnv(): SessionModeEnv {
  const env = import.meta.env as Record<string, unknown>;
  return {
    mode: typeof env.VITE_PORTAL_SESSION_MODE === "string" ? env.VITE_PORTAL_SESSION_MODE : undefined,
    production: env.PROD === true,
  };
}

/** The mode of this build. Read at call time so tests can stub the env. */
export function getPortalSessionMode(): PortalSessionMode {
  return resolvePortalSessionMode(readEnv());
}

/** True when no browser provider-Auth path may run (BFF or auth-unavailable). */
export function isProviderAuthForbidden(): boolean {
  return getPortalSessionMode() !== "legacy";
}

export function isBffSessionMode(): boolean {
  return getPortalSessionMode() === "bff";
}
