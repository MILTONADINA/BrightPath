/**
 * BPA-UX-JOURNEYS D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Single entry point for feature 41's pure verdict functions: journey package
 * gate, profile criterion matrix, view-state model and outcome-code mapping,
 * durable status restore and versioned correction, surface admission, the
 * design-token change gate, community capability and manual support handoff.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`).
 * It enables no route, navigation item, SDK operation or job and grants no
 * authority by itself. Role labels, rank and wildcards never create authority.
 *
 * Spec: features/feature-41-ux-journeys.md (FR-001..FR-013).
 */
export * from './ux-journeys/journey-package.policy';
export * from './ux-journeys/profile-matrix.policy';
export * from './ux-journeys/ui-outcome.policy';
export * from './ux-journeys/status-correction.policy';
export * from './ux-journeys/surface-admission.policy';
export * from './ux-journeys/design-token.policy';
export * from './ux-journeys/community-capability.policy';
export * from './ux-journeys/support-handoff.policy';
