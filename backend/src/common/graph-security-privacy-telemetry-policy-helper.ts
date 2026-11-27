/**
 * BPB-SECURITY-PRIVACY-TELEMETRY D2 - policy functions (non-activating).
 *
 * The anchor path named by features/feature-83-security-privacy-telemetry.md
 * ("Policy functions (D2 helper, pure)"). The implementations live beside
 * their callers in backend/src/privacy-rights; this module re-exports exactly
 * the named functions so the anchor and the code cannot drift. No I/O.
 */
export { telemetryAdmitted } from '../privacy-rights/telemetry-inventory.helper';
export { eventAllowed } from '../privacy-rights/analytics-event-policy.helper';
export { redactDiagnostic } from '../privacy-rights/crash-diagnostic.helper';
export {
  consentValid,
  queuedProcessingAdmitted,
} from '../privacy-rights/consent-scope.helper';
export { anonymizationAllowed } from '../privacy-rights/disclosure-analysis.helper';
export {
  rightsCaseIdentity,
  rightsClosable,
} from '../privacy-rights/rights-case-policy.helper';
export {
  restrictionBoundary,
  correctionIsAppend,
} from '../privacy-rights/rights-fulfilment.helper';
