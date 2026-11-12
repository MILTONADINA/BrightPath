/** Feature 42 portal BFF session boundary (ADR-005). */
export * from "./session-mode";
export * from "./bff-session-types";
export { BFF_CSRF_HEADER, csrfHeadersFor, getCsrfProof } from "./csrf-proof";
export { BFF_SESSION_BASE } from "./bff-session-http";
export {
  BffSessionClient,
  createBffSessionClient,
  getBffSessionClient,
  type BffSessionClientDeps,
} from "./bff-session-client";
export { createBffTransportHooks, stripBearer, type BffTransportHooks } from "./bff-transport";
export {
  purgeLocalPrivateState,
  purgeLegacyProviderSession,
  isPrivateStorageKey,
  type PurgeReason,
  type PurgeReport,
} from "./local-private-state";
export {
  registerCustodyStore,
  isCustodyStoreLocked,
  canPrincipalAccessCustodyStore,
  APPROVED_CUSTODY_POLICY,
} from "./custody-quarantine";
export { loadPrincipalData } from "./bff-principal-data";
export { useBffSessionState } from "./use-bff-session";
export {
  assertLegacyProviderAuth,
  isLegacyProviderAuthAllowed,
  ProviderAuthDisabledError,
  PROVIDER_AUTH_DISABLED_MESSAGE,
} from "./provider-auth-gate";
export {
  elevateBffSession,
  BFF_ELEVATION_PURPOSES,
  type BffElevationInput,
  type BffElevationOutcome,
  type BffElevationPurpose,
} from "./bff-elevation";
