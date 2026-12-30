/** ADR-007 T2: reviewed output evidence is bound to exact artifact-set bytes. */
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import { PRE_PRINCIPAL_EXECUTION_IDS as PRE_PRINCIPAL_MANIFEST_IDS } from '../common/release-pre-principal-ids';
import type {
  ProfileAdmissionContract,
  ProfileManifestBody,
} from './release-authority.types';

// Registered read-only in w-profile-r2-amendment-set-1128, commit 3ca91cfe54.
export const PRE_PRINCIPAL_RESPONSE_REQUIREMENT =
  'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001';
export const PRE_PRINCIPAL_RESPONSE_ACCEPTANCE =
  'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001';
export const PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND =
  'brightpath.pre-principal-response-proof.v1';
export interface PrePrincipalResponseProof {
  kind: typeof PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND;
  artifact_manifest_digest: string;
  catalogue_digest: string;
  backend_digest: string;
  observations: string[];
  evidence_digest: string;
}

export function prePrincipalResponseProven(
  body: ProfileManifestBody,
  contract: ProfileAdmissionContract | undefined,
  now: Date,
): boolean {
  const proof = contract?.pre_principal_response_proof;
  if (!contract || !proof) return false;
  const { evidence_digest, ...payload } = proof;
  if (
    proof.kind !== PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND ||
    proof.artifact_manifest_digest !== body.artifact_manifest_digest ||
    contract.artifact_manifest_digest !== body.artifact_manifest_digest ||
    proof.catalogue_digest !== contract.catalogue_digest ||
    evidence_digest !== sha256Digest(canonicalJson(payload)) ||
    canonicalJson(proof.observations) !==
      canonicalJson([
        'login-keyed-opaque-only',
        'refresh-keyed-opaque-only',
        'missing-key-refused',
        'logout-session-in-hand-empty',
      ])
  )
    return false;
  const window = contract.evidence[evidence_digest];
  if (
    !window ||
    !(
      Date.parse(window.effective_from) <= now.getTime() &&
      now.getTime() < Date.parse(window.effective_to) &&
      Date.parse(window.effective_from) <= Date.parse(body.effective_from) &&
      Date.parse(window.effective_to) >= Date.parse(body.effective_to)
    )
  )
    return false;
  return PRE_PRINCIPAL_MANIFEST_IDS.every((op) => {
    const expected = {
      catalogue_operation_id: op,
      requirement_id: PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
      acceptance_id: PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
      evidence_digest,
    };
    return (
      body.enabled_operations.includes(op) &&
      body.evidence_digests.includes(evidence_digest) &&
      body.evidence_bindings.some(
        (b) => canonicalJson(b) === canonicalJson(expected),
      ) &&
      contract.bindings.some(
        (b) => canonicalJson(b) === canonicalJson(expected),
      )
    );
  });
}
