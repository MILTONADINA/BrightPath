/** TEST-only hypothetical receipted baseline and cohort; not generator state. */
import { sha256Digest } from '../release-authority-canonical.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority-gate.helper';
import type {
  BootPolicy,
  ProfileManifestBody,
  SelectableManifest,
} from '../release-authority.types';
import { deploymentTargetKey } from '../release-authority.types';
import {
  manifestDigest,
  ownerReceipt,
  testBaselineBody,
  testSigner,
} from './release-authority.fixtures';
import { selectionRow } from './receipted-selection.fixtures';

export function syntheticPracticeSelection(
  source: ReleaseAuthorityBootSource,
  body: ProfileManifestBody,
): { rows: SelectableManifest[]; owner_receipt: string } {
  if (!source.policy_bytes) throw new Error('TEST fixture needs a boot source');
  const signer = testSigner('TEST-fixture-owner');
  const policy = JSON.parse(source.policy_bytes) as BootPolicy;
  policy.keys.push({
    key_id: signer.key_id,
    algorithm: 'ed25519',
    public_key: signer.publicKeyB64,
    roles: ['PROFILE_SIGNER', 'OWNER_APPROVER'],
    revoked: false,
  });
  const bytes = JSON.stringify(policy);
  Object.assign(source, {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
  });
  const baseline = testBaselineBody(body.artifact_manifest_digest, {
    target: body.target,
    effective_from: body.effective_from,
    effective_to: body.effective_to,
  });
  const receipt = ownerReceipt(signer, {
    target_key: deploymentTargetKey(body.target),
    manifest_digest: manifestDigest(baseline),
    from: 'STAGED',
    to: 'ENABLED',
    intent_id: 'TEST-fixture-enablement',
  });
  return {
    rows: [
      selectionRow(baseline, 'ENABLED', sha256Digest(bytes), signer),
      selectionRow(body, 'STAGED', sha256Digest(bytes), signer),
    ],
    owner_receipt: receipt,
  };
}
