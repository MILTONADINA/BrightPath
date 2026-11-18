/**
 * Capability ids for the feature 41 runtime operations
 * (features/feature-41-ux-journeys.md, FR-009 and FR-013).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label, role array or
 * hierarchy rank confers any of these. An operation gated by one refuses until a
 * grant source answers for the caller (see SupportHandoffCapabilityGrantPort in
 * backend/src/ux-journeys).
 */
export const UX_JOURNEYS_CAPABILITIES = [
  'support.handoff.create',
  'support.handoff.read',
  'support.handoff.reconcile',
] as const;

export type UxJourneysCapability = (typeof UX_JOURNEYS_CAPABILITIES)[number];
