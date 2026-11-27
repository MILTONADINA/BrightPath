/**
 * Feature 35 (surface contracts) operation vocabulary and grants.
 *
 * US-35.5 / FR-013: the operator release readiness viewer is a catalogued
 * CONTROL_PLANE read; it carries no school-content capability. The id below
 * is a proposed working id (ADR-007 is Proposed).
 *
 * Grants are DENY-BY-DEFAULT. OWNER-GRANT-001 is undecided, so no role is
 * granted any operation here. The route is additionally gated by the
 * PLATFORM_ADMIN role exactly like GET /platform/system/health; a role label
 * never creates authority (CLAUDE.md rule 10).
 */
export const SURFACE_CONTRACTS_OPERATIONS = {
  RELEASE_READINESS_READ: 'platform.release.readiness.read',
} as const;

export type SurfaceContractsOperation =
  (typeof SURFACE_CONTRACTS_OPERATIONS)[keyof typeof SURFACE_CONTRACTS_OPERATIONS];

export const SURFACE_CONTRACTS_OPERATION_CLASS: Readonly<
  Record<SurfaceContractsOperation, 'CONTROL_PLANE'>
> = Object.freeze({
  [SURFACE_CONTRACTS_OPERATIONS.RELEASE_READINESS_READ]: 'CONTROL_PLANE',
});

/** Role grants per operation; empty until OWNER-GRANT-001 is decided. */
export const SURFACE_CONTRACTS_GRANTS: Readonly<
  Record<SurfaceContractsOperation, readonly string[]>
> = Object.freeze({
  [SURFACE_CONTRACTS_OPERATIONS.RELEASE_READINESS_READ]: [],
});
