/** Amendment 4: only a verified v2/v3 installation can supply TCB-only ingress. */
import { HttpException } from '@nestjs/common';
import { BOOT_POLICY_V2_SCHEMA } from './boot-policy-v2.helper';
import { BOOT_POLICY_V3_SCHEMA } from './boot-policy-v3.helper';
import { BOOT_POLICY_V4_SCHEMA } from './boot-policy-v4.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { releaseControlRuntimeRefusal } from './release-control-runtime-admission.helper';
import type {
  ReleaseAuthorityBootSource,
  ReleaseAuthorityAdmission,
} from './release-authority-gate.helper';
import type { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';

export async function controlBootAdmission(
  boot: ReleaseAuthorityBootSource,
  store: Pick<ReleaseAuthorityStore, 'snapshot'>,
  operationId: string,
  controlOperation: string,
): Promise<ReleaseAuthorityAdmission | null> {
  const verdict = verifyInstalledBootPolicy(
    boot.policy_bytes,
    boot.anchor_digest,
    boot.observation,
  );
  if (
    !verdict.ok ||
    (verdict.policy.schema !== BOOT_POLICY_V2_SCHEMA &&
      verdict.policy.schema !== BOOT_POLICY_V3_SCHEMA &&
      verdict.policy.schema !== BOOT_POLICY_V4_SCHEMA) ||
    !verdict.policy.control_plane_operations.includes(controlOperation) ||
    !boot.catalogue?.ids.has(operationId) ||
    !boot.target ||
    !boot.artifact_manifest_digest ||
    releaseControlRuntimeRefusal(boot, process.env) !== null
  )
    return null;
  const targetKey = deploymentTargetKey(boot.target);
  const snapshot = await store.snapshot(targetKey);
  return {
    target_key: targetKey,
    operation_id: operationId,
    manifest_digest: null,
    control_operation: controlOperation,
    generation: snapshot.generation,
    // Closed control outcomes contain no business payload or streamed output.
    stream_bound: { max_bytes: 65_536, chunk_bytes: 4096 },
  };
}

/** Preserve the normal BFF authentication/CSRF contract; storage failures stay typed. */
export function prerequisiteFailure(
  error: unknown,
  deny: (reason: string) => never,
): never {
  if (error instanceof HttpException) throw error;
  return deny('PREREQUISITE_UNAVAILABLE');
}
