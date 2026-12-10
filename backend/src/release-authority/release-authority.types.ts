/**
 * ADR-007 (Proposed) signed operation-level release authority: shared wire and
 * durable types. Nothing here grants authority; ADR-007 stays Proposed and no
 * production key exists (OWNER-RELEASE-001 items 6-8 are owner actions).
 */
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import type { CredentialChannel } from '../auth/web-credentials/credential-channel';

/**
 * Host-neutral deployment-target identity (OWNER-RELEASE-001 basis; ADR-009):
 * a Vercel project/environment OR a self-hosted instance/environment.
 */
export type DeploymentTarget =
  | { kind: 'VERCEL'; project_id: string; environment: string }
  | { kind: 'SELF_HOSTED'; instance_id: string; environment: string };

/** ADR-007 section 2: the trusted computing base is exactly these eight. */
export const RELEASE_AUTHORITY_TCB = [
  'MANIFEST_VERIFIER',
  'BOOT_POLICY_KEY_CLOCK_READER',
  'ARTIFACT_CATALOGUE_IDENTITY_PROBE',
  'ADMISSION_ACTIVATION_CAS_ENGINE',
  'FENCE_READER_OPERATION_GATE',
  'CONTROL_PLANE_AUDIT_WRITER',
  'DISABLE_ONLY_RECOVERY_PATH',
  'LIVENESS_READINESS_PROBES',
] as const;
export type ReleaseAuthorityTcbComponent =
  (typeof RELEASE_AUTHORITY_TCB)[number];

/**
 * The closed control-plane operation list (TCB component 8). A boot policy
 * must list exactly these; adding an exempt operation needs a new source
 * version AND a new boot policy (RELEASE-AUTH-AC-005).
 */
export const RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS = [
  'backend:GET /api/v1/health',
  'backend:GET /api/v1/health/detailed',
  'control-plane:release-authority.admit-artifact',
  'control-plane:release-authority.admit-profile',
  'control-plane:release-authority.transition',
  'control-plane:release-authority.change-cohort',
  'control-plane:release-authority.revoke-key',
  'control-plane:release-authority.recover',
  'control-plane:release-authority.lookup',
] as const;

/**
 * OWNER_APPROVER signs owner receipts (OWNER-RELEASE-001 items 3 and 8):
 * re-enable, recovery, anti-rollback and any widening of authority.
 */
export type SignerRole =
  'ARTIFACT_SIGNER' | 'PROFILE_SIGNER' | 'OWNER_APPROVER' | 'RECOVERY_ROOT';
export type QuorumAction =
  'ADMIT_ARTIFACT' | 'ADMIT_PROFILE' | 'APPROVE_WIDENING';

/** Action roles are protocol authority, not policy-configurable aliases. */
export const RELEASE_AUTHORITY_ACTION_ROLES: Readonly<
  Record<QuorumAction, SignerRole>
> = {
  ADMIT_ARTIFACT: 'ARTIFACT_SIGNER',
  ADMIT_PROFILE: 'PROFILE_SIGNER',
  APPROVE_WIDENING: 'OWNER_APPROVER',
};

export interface BootPolicyKey {
  key_id: string;
  algorithm: 'ed25519';
  /** base64 DER SubjectPublicKeyInfo. Public material only. */
  public_key: string;
  roles: SignerRole[];
  revoked: boolean;
}

export interface BootPolicy {
  schema: string;
  policy_version: number;
  verifier_digest: string;
  manifest_schema_digests: { artifact: string; profile: string };
  keys: BootPolicyKey[];
  quorum: Record<QuorumAction, { role: SignerRole; threshold: number }>;
  key_registry_root: string;
  recovery_root: string;
  deployment_targets: DeploymentTarget[];
  max_clock_skew_ms: number;
  tcb_components: { component: ReleaseAuthorityTcbComponent; digest: string }[];
  control_plane_operations: string[];
  /** Amendment 4: present only in the separately verified v2 contract. */
  runtime?: unknown;
}

export interface ManifestSignature {
  key_id: string;
  algorithm: 'ed25519';
  signature: string;
}

/** Independently measured build inputs, never derived from the candidate manifest. */
export interface ArtifactBuildObservation {
  members: readonly { kind: string; digest: string }[];
  provenance_digest: string;
}

export interface ArtifactManifestBody {
  schema: string;
  artifact_manifest_id: string;
  target: DeploymentTarget;
  catalogue_digest: string;
  members: { kind: string; digest: string }[];
  client_contracts: string[];
  provenance_digest: string;
}

export type TaggedProfileScope =
  | { kind: 'PUBLICATION'; publication_id: string }
  | { kind: 'TENANT'; tenant_id: string }
  | { kind: 'SCHOOL'; tenant_id: string; leaf_school_id: string };

export interface RequirementEvidenceBinding {
  catalogue_operation_id: string;
  requirement_id: string;
  acceptance_id: string;
  evidence_digest: string;
}

export interface ProfileCompatibility {
  versions: Record<
    'portal' | 'pwa' | 'native' | 'api' | 'sdk' | 'database' | 'manifest',
    string[]
  >;
  effective_from: string;
  effective_to: string;
  coexistence_evidence_digest: string;
}

/** Independently reviewed input; never populated from candidate declarations. */
export interface ProfileAdmissionContract {
  /** Independently reviewed producer output, never a manifest declaration. */
  pre_principal_response_proof?: import('./pre-principal-response-evidence.helper').PrePrincipalResponseProof;
  artifact_manifest_digest: string;
  catalogue_digest: string;
  scope: TaggedProfileScope;
  surface_channel: { surface: string; channel: string };
  operation_scope_kinds: Readonly<Record<string, TaggedProfileScope['kind']>>;
  /** Complete trusted catalogue projection, including explicit dependency-free rows. */
  operation_dependencies: Readonly<Record<string, readonly string[]>>;
  credential_channels: Readonly<Record<string, readonly CredentialChannel[]>>;
  /** Exact reviewed measured values/quotas; no candidate-selected defaults. */
  policy_limits: Readonly<Record<string, number>>;
  bindings: readonly RequirementEvidenceBinding[];
  compatibility: ProfileCompatibility;
  evidence: Readonly<
    Record<string, { effective_from: string; effective_to: string }>
  >;
}

export interface ProfileManifestBody {
  schema: string;
  profile_manifest_id: string;
  artifact_manifest_digest: string;
  predecessor_digest: string | null;
  sequence: number;
  effective_from: string;
  effective_to: string;
  target: DeploymentTarget;
  cohort: { cohort_id: string; revision: number } | null;
  enabled_operations: string[];
  /** Declared byte bounds for operations that stream or own the raw response. */
  stream_bounds: Record<string, { max_bytes: number; chunk_bytes: number }>;
  dependencies: Record<string, string[]>;
  evidence_digests: string[];
  evidence_bindings: RequirementEvidenceBinding[];
  compatibility: ProfileCompatibility;
  scope: TaggedProfileScope;
  surface_channel: { surface: string; channel: string };
  abort_signals: string[];
  credential_channels: Record<string, CredentialChannel[]>;
  policy_limits: Record<string, number>;
  recovery_id: string;
}

export interface SignedEnvelope<B> {
  body: B;
  signatures: ManifestSignature[];
}

/** Immutable, content-addressed admission receipt (ADR-007 section 5). */
export interface AdmissionReceipt {
  kind: 'ARTIFACT' | 'PROFILE';
  manifest_digest: string;
  policy_digest: string;
  artifact_manifest_digest: string | null;
  sequence: number | null;
  signer_key_ids: readonly string[];
  checks: readonly string[];
  admitted_at: string;
  receipt_digest: string;
}

/** One admitted profile manifest as the selector/gate read it. */
export interface SelectableManifest {
  manifest_digest: string;
  target_key: string;
  state: ReleaseActivationState;
  cohort: { cohort_id: string; revision: number } | null;
  effective_from: Date;
  effective_to: Date;
  enabled_operations: readonly string[];
  sequence: number;
  policy_digest: string;
  artifact_manifest_digest: string;
  manifest_bytes: string;
  /**
   * The signed scope kind, set only from verified manifest bytes. Absent: not
   * verified, so never a tier-2 baseline (D10-3, profile-selector.helper).
   */
  scope_kind?: TaggedProfileScope['kind'];
  /** Set only from verified manifest bytes (release-authority-trust.helper). */
  stream_bounds?: Readonly<
    Record<string, { max_bytes: number; chunk_bytes: number }>
  >;
}

/** Durable snapshot read fresh on every protected boundary (no positive cache). */
export interface ReleaseAuthoritySnapshot {
  target_key: string;
  generation: bigint;
  manifests: SelectableManifest[];
  /** Database (authoritative) clock at the snapshot. */
  now: Date;
}

export function deploymentTargetKey(target: DeploymentTarget): string {
  return target.kind === 'VERCEL'
    ? `vercel:${target.project_id}:${target.environment}`
    : `self-hosted:${target.instance_id}:${target.environment}`;
}
