/**
 * BPA-SESSION-CUSTODY D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * The single entry point the spec names (Data Ownership "Implementation"):
 * controllers, gates and tests call these verdict functions instead of
 * duplicating comparison logic. Every export is pure (no Prisma, no Nest, no
 * clock, no network); it enables no route, profile row, SDK operation or job.
 *
 * - Custody claims, proposal vs accepted (FR-001, US-34.1)
 * - One credential authority, no second store, cookie+Bearer ambiguity, and
 *   credential channels per operation (FR-002, FR-003)
 * - Versioned security profile and activation comparison (FR-004, FR-005, US-34.2)
 * - Login / ceremony budgets (FR-006)
 * - Redacted legacy-credential inventory, receipt secret filter, rehearsal and
 *   retired-field scan (FR-007, FR-008, FR-009, US-34.3)
 *
 * Spec: features/feature-34-session-custody.md.
 */
export * from './session-custody/custody-claim.helper';
export * from './session-custody/credential-authority.helper';
export * from './session-custody/security-profile.helper';
export * from './session-custody/security-profile-comparison.helper';
export * from './session-custody/login-budget.helper';
export * from './session-custody/evidence-receipt-filter.helper';
export * from './session-custody/legacy-credential.helper';
export * from './session-custody/legacy-credential-scan.helper';
