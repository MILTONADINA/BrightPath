/** Synthetic selection snapshots, never a practice activation or owner act. */
import type { CohortAssignment } from '../profile-selector.helper';
import type {
  ProfileManifestBody,
  SelectableManifest,
  TaggedProfileScope,
} from '../release-authority.types';
import { deploymentTargetKey } from '../release-authority.types';
import {
  manifestDigest,
  ownerReceipt,
  signEnvelope,
  testBaselineBody,
  testProfileBody,
  withPrePrincipalOps,
  type TestSigner,
} from './release-authority.fixtures';

export function selectionProfileBody(
  artifact: string,
  overrides: Partial<ProfileManifestBody> = {},
): ProfileManifestBody {
  return withPrePrincipalOps(testProfileBody(artifact, overrides));
}

export const TEST_SELECTION_COHORT = {
  cohort_id: 'selection-fixture',
  revision: 1,
};

export function selectionAssignment(
  scope: TaggedProfileScope,
): CohortAssignment {
  if (scope.kind === 'PUBLICATION')
    throw new Error('publication has no cohort');
  return {
    tenant_id: scope.tenant_id,
    school_id: scope.kind === 'SCHOOL' ? scope.leaf_school_id : null,
    ...TEST_SELECTION_COHORT,
    generation: 1,
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: new Date('2027-01-01T00:00:00Z'),
  };
}

/** The receipt is labelled TEST provenance; no real target is activated. */
export function selectionBaseline(
  artifact: string,
  policyDigest: string,
  signer: TestSigner,
  overrides: Partial<ProfileManifestBody> = {},
): SelectableManifest & { test_owner_receipt: string } {
  const body = testBaselineBody(artifact, overrides);
  const digest = manifestDigest(body);
  const receipt = ownerReceipt(signer, {
    target_key: deploymentTargetKey(body.target),
    manifest_digest: digest,
    from: 'STAGED',
    to: 'ENABLED',
    intent_id: 'TEST-selection-baseline',
  });
  return {
    ...selectionRow(body, 'ENABLED', policyDigest, signer),
    test_owner_receipt: receipt,
  };
}

export function selectionRow(
  body: ProfileManifestBody,
  state: SelectableManifest['state'],
  policyDigest: string,
  signer: TestSigner,
): SelectableManifest {
  return {
    manifest_digest: manifestDigest(body),
    target_key: deploymentTargetKey(body.target),
    state,
    cohort: body.cohort,
    scope_kind: body.scope.kind,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: policyDigest,
    artifact_manifest_digest: body.artifact_manifest_digest,
    manifest_bytes: signEnvelope(body, [signer]),
  };
}
