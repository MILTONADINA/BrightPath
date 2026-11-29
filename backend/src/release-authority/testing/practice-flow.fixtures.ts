/**
 * TEST support for the ADR-007 practice path: a practice target, two
 * throwaway practice signers in memory, the policy the practice generator
 * emits (root key = RECOVERY_ROOT + OWNER_APPROVER; online owner key never
 * root), a signed artifact and the contexts the control plane would resolve.
 * No private key is written anywhere. Excluded from the production build.
 */
import type {
  AdmissionContext,
  PriorProfile,
} from '../manifest-admission.helper';
import { sha256Digest } from '../release-authority-canonical.helper';
import {
  deploymentTargetKey,
  type BootPolicy,
  type DeploymentTarget,
  type ProfileAdmissionContract,
  type ProfileManifestBody,
} from '../release-authority.types';
import {
  manifestDigest,
  ownerReceipt,
  signEnvelope,
  testPolicy,
  testSigner,
  TEST_CATALOGUE_IDS,
  type TestSigner,
} from './release-authority.fixtures';
import { responseFixture } from './response-evidence.fixtures';
import type { PrePrincipalResponseProof } from '../pre-principal-response-evidence.helper';
import type { ReleaseActivationState } from '../../release-activation/release-activation-states';

export const PRACTICE_TARGET: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'practice-staging-1129',
  environment: 'practice-local-staging',
};
export const PRACTICE_TARGET_KEY = deploymentTargetKey(PRACTICE_TARGET);

export interface PracticeWorld {
  target: DeploymentTarget;
  target_key: string;
  owner: TestSigner;
  root: TestSigner;
  stranger: TestSigner;
  policy: BootPolicy;
  policy_digest: string;
  artifact_bytes: string;
  artifact_digest: string;
  catalogue_digest: string;
  proof: PrePrincipalResponseProof;
  /** Window all manifests and receipts of the world share. */
  from: string;
  to: string;
  context(contract?: ProfileAdmissionContract): AdmissionContext;
  sign(body: ProfileManifestBody, by?: TestSigner): string;
  receipt(fields: {
    manifest_digest: string;
    from: ReleaseActivationState;
    to: ReleaseActivationState;
    intent_id: string;
    target_key?: string;
    by?: TestSigner;
  }): string;
}

export function practiceWorld(
  target: DeploymentTarget = PRACTICE_TARGET,
): PracticeWorld {
  const owner = testSigner('practice-owner-test');
  const root = testSigner('practice-root-test');
  const stranger = testSigner('practice-stranger-test');
  const policy = testPolicy(
    [
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
      { signer: root, roles: ['RECOVERY_ROOT', 'OWNER_APPROVER'] },
    ],
    {
      deployment_targets: [target],
      recovery_root: root.key_id,
      key_registry_root: 'practice-key-registry-root',
    },
  );
  const response = responseFixture(target);
  if (!response.proof) throw new Error('practice world needs a response proof');
  const now = Date.now();
  const from = new Date(now - 3_600_000).toISOString();
  const to = new Date(now + 30 * 86_400_000).toISOString();
  const policyDigest = sha256Digest(JSON.stringify(policy));
  return {
    target,
    target_key: deploymentTargetKey(target),
    owner,
    root,
    stranger,
    policy,
    policy_digest: policyDigest,
    artifact_bytes: signEnvelope(response.artifact, [owner]),
    artifact_digest: manifestDigest(response.artifact),
    catalogue_digest: response.artifact.catalogue_digest,
    proof: response.proof,
    from,
    to,
    context: (contract) => ({
      policy,
      policy_digest: policyDigest,
      target,
      catalogue_digest: response.artifact.catalogue_digest,
      catalogue_ids: TEST_CATALOGUE_IDS,
      observed_build: {
        members: response.artifact.members,
        provenance_digest: response.artifact.provenance_digest,
      },
      profile_contract: contract,
      now: new Date(),
    }),
    sign: (body, by = owner) => signEnvelope(body, [by]),
    receipt: (fields) =>
      ownerReceipt(
        fields.by ?? root,
        {
          target_key: fields.target_key ?? deploymentTargetKey(target),
          manifest_digest: fields.manifest_digest,
          from: fields.from,
          to: fields.to,
          intent_id: fields.intent_id,
        },
        { issued_at: from, expires_at: to },
      ),
  };
}

export type { PriorProfile };
