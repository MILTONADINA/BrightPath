/**
 * BPB-SECURITY-CONTENT-HEADERS D2 - pure fail-closed policy helper.
 *
 * One entry point (`securityContentHeadersPolicy`) over the feature 79 pure
 * verdicts: the header-policy evaluator, the redirect allowlist matcher, the
 * context-encoder selector, the rich-text sanitiser, the detected-type upload
 * classifier and the unknown/authority-field rejection rule. No I/O, no clock,
 * no Nest. It enables no route and grants no authority by itself.
 *
 * Spec: features/feature-79-security-content-headers.md (Assumptions: "The D2
 * deliverable is a pure fail-closed helper ...").
 */
import { findAuthorityFields } from './security-content/authority-fields.helper';
import { selectContextEncoder } from './security-content/context-encoders.helper';
import { classifyUpload } from './security-content/detected-file-type.helper';
import {
  HeaderPolicy,
  compareEnvironmentHeaderSets,
  evaluateResponseHeaders,
} from './security-content/header-policy.helper';
import { matchRedirectTarget } from './security-content/redirect-allowlist.helper';
import { sanitizeRichText } from './security-content/rich-text-sanitizer.helper';

export * from './security-content/authority-fields.helper';
export * from './security-content/context-encoders.helper';
export * from './security-content/detected-file-type.helper';
export * from './security-content/header-policy.helper';
export * from './security-content/redirect-allowlist.helper';
export * from './security-content/rich-text-sanitizer.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 header policy per surface (O-79-1, O-79-2, O-79-7):
 * no provider origins, no HSTS preload until LB-29, no violation reporting in
 * production. First-party origins are supplied by the caller (domains are an
 * LB-29 decision, not a constant in code).
 */
export function firstSchoolHeaderPolicy(
  surface: HeaderPolicy['surface'],
  environment: string,
  firstPartyOrigins: readonly string[],
): HeaderPolicy {
  return {
    surface,
    environment,
    firstPartyOrigins: [...firstPartyOrigins],
    approvedProviderOrigins: [],
    requireCsp: surface !== 'api',
    hstsPreloadApproved: false,
    allowViolationReporting: environment === 'staging',
  };
}

export const securityContentHeadersPolicy = Object.freeze({
  evaluateResponseHeaders,
  compareEnvironmentHeaderSets,
  matchRedirectTarget,
  selectContextEncoder,
  sanitizeRichText,
  classifyUpload,
  findAuthorityFields,
  firstSchoolHeaderPolicy,
});
