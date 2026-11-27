/**
 * Deny browser provider Auth at retained compatibility entry points.
 * ADR-005 rollout step 6 removed legacy browser provider sessions. In `bff`
 * mode NestJS owns ceremonies; `unavailable` renders auth-unavailable.
 * This module imports no Supabase client.
 */
import { getPortalSessionMode, type PortalSessionMode } from "./session-mode";

export const PROVIDER_AUTH_DISABLED_MESSAGE =
  "This sign-in step is not available for this portal right now.";

/** Thrown whenever a retained provider-Auth entry point is called. */
export class ProviderAuthDisabledError extends Error {
  readonly mode: PortalSessionMode;

  constructor(mode: PortalSessionMode) {
    super(PROVIDER_AUTH_DISABLED_MESSAGE);
    this.name = "ProviderAuthDisabledError";
    this.mode = mode;
  }
}

/** Legacy browser provider Auth is disabled in every mode. */
export function isLegacyProviderAuthAllowed(): boolean {
  return false;
}

/** Always throws before any provider call. */
export function assertLegacyProviderAuth(): void {
  throw new ProviderAuthDisabledError(getPortalSessionMode());
}
