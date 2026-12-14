/** INV-AUTHZ-156: anchored v3 inputs for scheduler boundary unit tests. */
import {
  CONTROL_PLANE_PREREQUISITE_ROUTES,
  CONTROL_PLANE_V2_ROUTES,
} from '../boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from '../boot-policy-v3.helper';
import type { BootObservation } from '../boot-policy-verifier.helper';
import { sha256Digest } from '../release-authority-canonical.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority-gate.helper';
import type { BootPolicy } from '../release-authority.types';
import { SCHEDULED_CONTROL_PLANE_JOBS } from '../scheduled-control-plane.catalogue';
import {
  testObservation,
  testPolicy,
  testSigner,
} from './release-authority.fixtures';

export function scheduledPolicy(): BootPolicy {
  return testPolicy(
    [
      {
        signer: testSigner('test-key-1'),
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ],
    {
      schema: BOOT_POLICY_V3_SCHEMA,
      control_plane_operations: [...CONTROL_PLANE_V3_OPERATIONS],
      runtime: {
        profile_contract_digest: sha256Digest('test profile contract'),
        bootstrap_baseline_digest: sha256Digest('test bootstrap baseline'),
        bootstrap_contract_digest: sha256Digest('test bootstrap contract'),
      },
    },
  );
}

export function scheduledObservation(): BootObservation {
  return testObservation({
    catalogue_ids: new Set([
      ...testObservation().catalogue_ids,
      ...[...CONTROL_PLANE_V2_ROUTES, ...CONTROL_PLANE_PREREQUISITE_ROUTES].map(
        ([method, path]) => `backend:${method} ${path}`,
      ),
      ...SCHEDULED_CONTROL_PLANE_JOBS.map((job) => `backend:GET ${job.path}`),
    ]),
  });
}

export function scheduledBoot(): ReleaseAuthorityBootSource {
  const policy = scheduledPolicy();
  const bytes = JSON.stringify(policy);
  const observation = scheduledObservation();
  return {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation,
    target: observation.target,
    catalogue: {
      digest: sha256Digest('test catalogue'),
      ids: observation.catalogue_ids,
    },
    artifact_manifest_digest: sha256Digest('test artifact'),
  };
}
