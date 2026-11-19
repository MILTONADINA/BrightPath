/**
 * `bff` is the only conforming portal session mode: NestJS owns the session
 * and browser credentials stay in an opaque HttpOnly cookie. Explicit `off`
 * resolves to `unavailable`, which renders the auth-unavailable state.
 * Legacy browser provider sessions were removed per ADR-005 rollout step 6;
 * all other configuration values resolve to `bff` in every build.
 */
export type PortalSessionMode = "bff" | "unavailable";
export interface SessionModeEnv { mode?: string; production: boolean }

export function resolvePortalSessionMode(env: SessionModeEnv): PortalSessionMode {
  return env.mode?.trim().toLowerCase() === "off" ? "unavailable" : "bff";
}
export function getPortalSessionMode(): PortalSessionMode {
  return resolvePortalSessionMode({ mode: import.meta.env.VITE_PORTAL_SESSION_MODE, production: import.meta.env.PROD });
}
/** Browser provider credentials are forbidden in every build. */
export function isProviderAuthForbidden(): boolean { return true; }
export function isBffSessionMode(): boolean { return getPortalSessionMode() === "bff"; }
