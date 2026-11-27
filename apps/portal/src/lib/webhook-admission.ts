/**
 * Feature 76 FR-001 (BP-INT-WEBHOOK-001, O-76-1). Tenant webhooks are not
 * admitted in any release profile, so the portal does not advertise them:
 * the Webhooks tab is not rendered. This is presentation only; the backend
 * webhook routes answer 404 RELEASE.OPERATION.DISABLED regardless (server
 * denial first, navigation second). It changes only with a profile that
 * admits the feature.
 */
export const WEBHOOKS_ADMITTED = false;
