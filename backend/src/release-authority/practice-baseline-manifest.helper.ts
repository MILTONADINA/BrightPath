/**
 * ADR-007 section 6 (D10-9) and T3: the cohort-free `PUBLICATION` baseline of
 * ONE deployment target. Its scope value is the target's own key, and it lists
 * exactly the three pre-principal operations from the single data leaf
 * (`common/release-pre-principal-ids.ts`), never a second list.
 *
 * This builds only the unsigned body and the reviewed contract that admission
 * compares it with. It holds no key and signs nothing: the signer is whoever
 * calls it (a practice signer in tests and in the practice generator; for a
 * real target the signer is the owner's act, never an agent's).
 */
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import { PROFILE_MANIFEST_SCHEMA } from './manifest-admission.helper';
import {
  PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
  PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
  type PrePrincipalResponseProof,
} from './pre-principal-response-evidence.helper';
import {
  deploymentTargetKey,
  type DeploymentTarget,
  type ProfileAdmissionContract,
  type ProfileCompatibility,
  type ProfileManifestBody,
  type RequirementEvidenceBinding,
} from './release-authority.types';

export interface PracticeBaselineInput {
  target: DeploymentTarget;
  /** Digest of the admitted artifact manifest the baseline is bound to. */
  artifact_manifest_digest: string;
  catalogue_digest: string;
  /** Every execution id of the catalogue (the trusted dependency graph's keys). */
  catalogue_ids: Iterable<string>;
  /** The pre-principal response proof produced for exactly that artifact. */
  proof: PrePrincipalResponseProof;
  sequence: number;
  effective_from: string;
  effective_to: string;
  /** The reviewed evidence window; defaults to the baseline's own window. */
  evidence_window?: { effective_from: string; effective_to: string };
}

const STREAM_BOUND = { max_bytes: 1_048_576, chunk_bytes: 65_536 };
const SURFACE = { surface: 'PORTAL', channel: 'web-production' };

function bindings(proof: PrePrincipalResponseProof) {
  return PRE_PRINCIPAL_EXECUTION_IDS.map((op): RequirementEvidenceBinding => ({
    catalogue_operation_id: op,
    requirement_id: PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
    acceptance_id: PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
    evidence_digest: proof.evidence_digest,
  }));
}

function compatibility(input: PracticeBaselineInput): ProfileCompatibility {
  const reviewed = (what: string) => [`practice-${what}`];
  return {
    versions: {
      portal: reviewed('portal'),
      pwa: reviewed('pwa'),
      native: reviewed('native'),
      api: reviewed('api'),
      sdk: reviewed('sdk'),
      database: reviewed('database'),
      manifest: reviewed('manifest'),
    },
    effective_from: input.effective_from,
    effective_to: input.effective_to,
    coexistence_evidence_digest: input.proof.evidence_digest,
  };
}

const bffOnly = () =>
  Object.fromEntries(
    PRE_PRINCIPAL_EXECUTION_IDS.map((op) => [op, ['BFF_SESSION' as const]]),
  );

export function practiceBaselineBody(
  input: PracticeBaselineInput,
): ProfileManifestBody {
  const ids = [...PRE_PRINCIPAL_EXECUTION_IDS];
  return {
    schema: PROFILE_MANIFEST_SCHEMA,
    profile_manifest_id: `practice-baseline-${input.sequence}`,
    artifact_manifest_digest: input.artifact_manifest_digest,
    predecessor_digest: null,
    sequence: input.sequence,
    effective_from: input.effective_from,
    effective_to: input.effective_to,
    target: input.target,
    cohort: null,
    enabled_operations: ids,
    stream_bounds: Object.fromEntries(
      ids.map((id) => [id, { ...STREAM_BOUND }]),
    ),
    dependencies: {},
    evidence_digests: [input.proof.evidence_digest],
    evidence_bindings: bindings(input.proof),
    compatibility: compatibility(input),
    scope: {
      kind: 'PUBLICATION',
      publication_id: deploymentTargetKey(input.target),
    },
    surface_channel: { ...SURFACE },
    abort_signals: ['error_rate_5xx'],
    credential_channels: bffOnly(),
    policy_limits: { max_response_bytes: STREAM_BOUND.max_bytes },
    recovery_id: `practice-recovery-${input.sequence}`,
  };
}

/** The reviewed projection admission and ENABLED compare the body with. */
export function practiceBaselineContract(
  input: PracticeBaselineInput,
): ProfileAdmissionContract {
  return {
    artifact_manifest_digest: input.artifact_manifest_digest,
    catalogue_digest: input.catalogue_digest,
    scope: {
      kind: 'PUBLICATION',
      publication_id: deploymentTargetKey(input.target),
    },
    surface_channel: { ...SURFACE },
    operation_scope_kinds: Object.fromEntries(
      PRE_PRINCIPAL_EXECUTION_IDS.map((op) => [op, 'PUBLICATION' as const]),
    ),
    operation_dependencies: Object.fromEntries(
      [...input.catalogue_ids].map((op) => [op, [] as string[]]),
    ),
    credential_channels: bffOnly(),
    policy_limits: { max_response_bytes: STREAM_BOUND.max_bytes },
    bindings: bindings(input.proof),
    compatibility: compatibility(input),
    evidence: {
      [input.proof.evidence_digest]: input.evidence_window ?? {
        effective_from: input.effective_from,
        effective_to: input.effective_to,
      },
    },
    pre_principal_response_proof: input.proof,
  };
}
