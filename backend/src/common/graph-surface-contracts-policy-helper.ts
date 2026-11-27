/**
 * BPA-SURFACE-CONTRACTS D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Shared vocabulary for feature 35 (features/feature-35-surface-contracts.md):
 * the typed refusal descriptors, content-addressed identity primitives and
 * the mutable-reference test every D3 verdict helper reuses
 * (blueprint-effective-identity, surface-structure, surface-boundaries,
 * surface-credential-paths, client-contract-symmetry, release-artifact-set,
 * release-coexistence).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network, no filesystem. It reads no tenant data, enables no route,
 * navigation item, SDK operation or job and grants no authority by itself.
 * Per decisions STRUCT-CLOSED-CLASS / STRUCT-MODULE-PATH-WIDEN feature 35 keeps
 * manifests and bindings as signed, content-addressed FILES for the first
 * profile (no table), so callers (scripts/ gates, tests, the operator health
 * controller) gather the facts and ask these modules for the verdict.
 *
 * Error codes are WORKING LABELS in DOMAIN.CATEGORY.SPECIFIC form; registering
 * them in backend/src/common/errors/error-codes.ts belongs to feature 53
 * (LB-11). CLIENT.VERSION.UNSUPPORTED / 426 is decided by O-35-4.
 */
import { createHash } from 'crypto';

// --------------------------------------------------------------- refusals

export type SurfaceContractRefusalReason =
  // US-35.1 effective Blueprint
  | 'blueprint_bytes_mismatch'
  | 'blueprint_blob_mismatch'
  | 'blueprint_commit_mismatch'
  | 'blueprint_signer_unauthorized'
  | 'blueprint_not_yet_effective'
  | 'mutable_authority_evidence'
  | 'manifest_span_stale'
  | 'manifest_trace_missing'
  | 'manifest_objection_unresolved'
  | 'receipt_wrong_profile'
  | 'receipt_wrong_date'
  | 'receipt_wrong_document'
  | 'receipt_missing'
  | 'authority_outside_competence'
  // US-35.2 surfaces
  | 'surface_technology_mismatch'
  | 'surface_render_mode_forbidden'
  | 'surface_journey_unapproved'
  | 'surface_target_forbidden'
  | 'surface_webview_forbidden'
  | 'surface_tailwind_forbidden'
  | 'surface_embedded_portal_forbidden'
  | 'accessibility_evidence_missing'
  // US-35.3 credential paths
  | 'credential_mixed'
  | 'credential_missing'
  | 'credential_channel_not_admitted'
  | 'operation_not_catalogued'
  | 'provider_business_call_forbidden'
  // US-35.4 client contract
  | 'contract_openapi_stale'
  | 'contract_projection_stale'
  | 'contract_projection_missing'
  | 'contract_generator_drift'
  | 'contract_wire_semantics_changed'
  // US-35.5 artifact set
  | 'artifact_member_substituted'
  | 'artifact_member_missing'
  | 'artifact_member_unlisted'
  | 'artifact_member_duplicate'
  | 'artifact_member_invalid'
  | 'artifact_mutable_reference'
  | 'artifact_identity_missing'
  | 'artifact_environment_mismatch'
  | 'artifact_version_mismatch'
  | 'artifact_evidence_invalidated'
  | 'readiness_evidence_missing'
  | 'verification_invalid'
  // US-35.6 coexistence
  | 'client_version_unsupported'
  | 'compat_combination_unproven'
  | 'migration_order_invalid'
  | 'migration_contract_premature'
  | 'migration_rehearsal_missing'
  | 'backfill_out_of_tenant'
  | 'recovery_incompatible'
  | 'recovery_floor_lowered'
  | 'recovery_rehearsal_missing';

export interface SurfaceContractRefusalDescriptor {
  readonly status: 403 | 409 | 412 | 422 | 426;
  readonly code: string;
  readonly retryable: boolean;
}

const r = (
  status: SurfaceContractRefusalDescriptor['status'],
  code: string,
  retryable = false,
): SurfaceContractRefusalDescriptor => ({ status, code, retryable });

/** Working labels only (feature 53 registers the final registry entries). */
export const SURFACE_CONTRACT_REFUSALS: Readonly<
  Record<SurfaceContractRefusalReason, SurfaceContractRefusalDescriptor>
> = {
  blueprint_bytes_mismatch: r(409, 'BLUEPRINT.BINDING.BYTES_MISMATCH'),
  blueprint_blob_mismatch: r(409, 'BLUEPRINT.BINDING.BLOB_MISMATCH'),
  blueprint_commit_mismatch: r(409, 'BLUEPRINT.BINDING.COMMIT_MISMATCH'),
  blueprint_signer_unauthorized: r(
    403,
    'BLUEPRINT.BINDING.SIGNER_UNAUTHORIZED',
  ),
  blueprint_not_yet_effective: r(409, 'BLUEPRINT.BINDING.NOT_EFFECTIVE'),
  mutable_authority_evidence: r(422, 'BLUEPRINT.EVIDENCE.MUTABLE'),
  manifest_span_stale: r(409, 'BLUEPRINT.MANIFEST.SPAN_STALE'),
  manifest_trace_missing: r(409, 'BLUEPRINT.MANIFEST.TRACE_MISSING'),
  manifest_objection_unresolved: r(409, 'BLUEPRINT.MANIFEST.OBJECTION_OPEN'),
  receipt_wrong_profile: r(409, 'BLUEPRINT.RECEIPT.WRONG_PROFILE'),
  receipt_wrong_date: r(409, 'BLUEPRINT.RECEIPT.WRONG_DATE'),
  receipt_wrong_document: r(409, 'BLUEPRINT.RECEIPT.WRONG_DOCUMENT'),
  receipt_missing: r(409, 'BLUEPRINT.RECEIPT.MISSING'),
  authority_outside_competence: r(
    403,
    'BLUEPRINT.AUTHORITY.OUTSIDE_COMPETENCE',
  ),
  surface_technology_mismatch: r(422, 'SURFACE.STRUCTURE.TECHNOLOGY_MISMATCH'),
  surface_render_mode_forbidden: r(422, 'SURFACE.STRUCTURE.RENDER_MODE'),
  surface_journey_unapproved: r(422, 'SURFACE.STRUCTURE.JOURNEY_UNAPPROVED'),
  surface_target_forbidden: r(422, 'SURFACE.BOUNDARY.TARGET_FORBIDDEN'),
  surface_webview_forbidden: r(422, 'SURFACE.BOUNDARY.WEBVIEW_FORBIDDEN'),
  surface_tailwind_forbidden: r(422, 'SURFACE.BOUNDARY.TAILWIND_FORBIDDEN'),
  surface_embedded_portal_forbidden: r(422, 'SURFACE.BOUNDARY.EMBEDDED_PORTAL'),
  accessibility_evidence_missing: r(
    422,
    'SURFACE.ACCESSIBILITY.EVIDENCE_MISSING',
  ),
  credential_mixed: r(403, 'AUTH.CREDENTIAL.MIXED'),
  credential_missing: r(403, 'AUTH.CREDENTIAL.MISSING'),
  credential_channel_not_admitted: r(
    403,
    'AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED',
  ),
  operation_not_catalogued: r(403, 'AUTH.CREDENTIAL.OPERATION_NOT_CATALOGUED'),
  provider_business_call_forbidden: r(403, 'SURFACE.CREDENTIAL.PROVIDER_CALL'),
  contract_openapi_stale: r(412, 'CONTRACT.FRESHNESS.OPENAPI_STALE'),
  contract_projection_stale: r(412, 'CONTRACT.FRESHNESS.PROJECTION_STALE'),
  contract_projection_missing: r(412, 'CONTRACT.FRESHNESS.PROJECTION_MISSING'),
  contract_generator_drift: r(412, 'CONTRACT.FRESHNESS.GENERATOR_DRIFT'),
  contract_wire_semantics_changed: r(409, 'CONTRACT.WIRE.SEMANTICS_CHANGED'),
  artifact_member_substituted: r(409, 'RELEASE.ARTIFACT.SUBSTITUTED'),
  artifact_member_missing: r(409, 'RELEASE.ARTIFACT.MISSING'),
  artifact_member_unlisted: r(409, 'RELEASE.ARTIFACT.UNLISTED'),
  artifact_member_duplicate: r(409, 'RELEASE.ARTIFACT.DUPLICATE'),
  artifact_member_invalid: r(422, 'RELEASE.ARTIFACT.MEMBER_INVALID'),
  artifact_mutable_reference: r(409, 'RELEASE.ARTIFACT.MUTABLE_REFERENCE'),
  artifact_identity_missing: r(422, 'RELEASE.ARTIFACT.IDENTITY_MISSING'),
  artifact_environment_mismatch: r(
    409,
    'RELEASE.ARTIFACT.ENVIRONMENT_MISMATCH',
  ),
  artifact_version_mismatch: r(409, 'RELEASE.ARTIFACT.VERSION_MISMATCH'),
  artifact_evidence_invalidated: r(409, 'RELEASE.EVIDENCE.INVALIDATED'),
  readiness_evidence_missing: r(409, 'RELEASE.READINESS.EVIDENCE_MISSING'),
  verification_invalid: r(409, 'RELEASE.VERIFICATION.INVALID'),
  client_version_unsupported: r(426, 'CLIENT.VERSION.UNSUPPORTED'),
  compat_combination_unproven: r(409, 'RELEASE.COMPAT.UNPROVEN'),
  migration_order_invalid: r(409, 'RELEASE.MIGRATION.ORDER_INVALID'),
  migration_contract_premature: r(409, 'RELEASE.MIGRATION.CONTRACT_PREMATURE'),
  migration_rehearsal_missing: r(409, 'RELEASE.MIGRATION.REHEARSAL_MISSING'),
  backfill_out_of_tenant: r(403, 'RELEASE.BACKFILL.OUT_OF_TENANT'),
  recovery_incompatible: r(409, 'RELEASE.RECOVERY.INCOMPATIBLE'),
  recovery_floor_lowered: r(409, 'RELEASE.RECOVERY.FLOOR_LOWERED'),
  recovery_rehearsal_missing: r(409, 'RELEASE.RECOVERY.REHEARSAL_MISSING'),
};

/** One typed finding: the reason plus a non-secret locator (path, id, kind). */
export interface SurfaceContractFinding {
  readonly reason: SurfaceContractRefusalReason;
  readonly subject: string;
}

export const finding = (
  reason: SurfaceContractRefusalReason,
  subject: string,
): SurfaceContractFinding => ({ reason, subject });

/** Collapses a finding list to the distinct reasons, first-seen order. */
export function reasonsOf(
  findings: readonly SurfaceContractFinding[],
): SurfaceContractRefusalReason[] {
  return [...new Set(findings.map((f) => f.reason))];
}

// ------------------------------------------------- content-addressed identity

const SHA256_DIGEST = /^sha256:[0-9a-f]{64}$/;
const GIT_OBJECT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** `sha256:<64 lowercase hex>` - the only digest form a member may carry. */
export function isContentDigest(value: unknown): value is string {
  return typeof value === 'string' && SHA256_DIGEST.test(value);
}

/** A full SHA-1 or SHA-256 Git object id (abbreviations are not identities). */
export function isGitObjectId(value: unknown): value is string {
  return typeof value === 'string' && GIT_OBJECT_ID.test(value);
}

/**
 * FR-002 / FR-014: anything that is not an immutable digest or full object id
 * is a mutable reference - a version string, tag, branch, date, header value
 * or deployment URL. Mutable references never prove identity.
 */
export function isMutableReference(value: unknown): boolean {
  return !isContentDigest(value) && !isGitObjectId(value);
}

export function sha256Digest(bytes: Uint8Array | string): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/** Git blob object id (SHA-1 object format): sha1("blob <len>\0" + bytes). */
export function gitBlobId(bytes: Uint8Array | string): string {
  const body = typeof bytes === 'string' ? Buffer.from(bytes, 'utf8') : bytes;
  return createHash('sha1')
    .update(`blob ${body.length}\0`)
    .update(body)
    .digest('hex');
}

/** Stable digest of a JSON value (sorted keys) for fixture and set identity. */
export function canonicalJsonDigest(value: unknown): string {
  return sha256Digest(canonicalJson(value));
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.keys(value as Record<string, unknown>)
    .sort()
    .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
    .map(
      (k) =>
        `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`,
    );
  return `{${entries.join(',')}}`;
}

// ------------------------------------------------------------ graph phases

/** Feature graph phase order (D1 spec -> D5 acceptance), FR-004. */
export const GRAPH_PHASES = ['D1', 'D2', 'D3', 'D4', 'D5'] as const;
export type GraphPhase = (typeof GRAPH_PHASES)[number];

export function phaseIndex(phase: GraphPhase): number {
  return GRAPH_PHASES.indexOf(phase);
}
