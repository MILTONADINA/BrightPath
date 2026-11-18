/**
 * Feature 42 FR-002 (BP-BLUEPRINT-0112-001): one deny-by-default gate for the
 * remaining transitional browser provider-Auth call sites (reauth, passkey
 * exchange, signup/invitation helpers, the legacy auth services and the
 * legacy Bearer token getter of `backendApi`).
 *
 * Provider Auth may run only in the non-production `legacy` mode. In `bff`
 * mode the ceremony belongs to NestJS (lib/web-session); in `unavailable`
 * mode the portal shows the explicit auth-unavailable state. This module
 * imports no Supabase client.
 */
import { getPortalSessionMode, type PortalSessionMode } from "./session-mode";

export const PROVIDER_AUTH_DISABLED_MESSAGE =
  "This sign-in step is not available for this portal right now.";

/** Thrown by a gated call site outside the legacy mode. */
export class ProviderAuthDisabledError extends Error {
  readonly mode: PortalSessionMode;

  constructor(mode: PortalSessionMode) {
    super(PROVIDER_AUTH_DISABLED_MESSAGE);
    this.name = "ProviderAuthDisabledError";
    this.mode = mode;
  }
}

/** True only in the non-production legacy mode. */
export function isLegacyProviderAuthAllowed(): boolean {
  return getPortalSessionMode() === "legacy";
}

/** Throws before any provider call unless the legacy mode is active. */
export function assertLegacyProviderAuth(): void {
  const mode = getPortalSessionMode();
  if (mode !== "legacy") throw new ProviderAuthDisabledError(mode);
}
