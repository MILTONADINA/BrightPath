import type { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestBinding } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_PREREQUISITE_BINDINGS,
} from './boot-policy-v3.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  scheduledJobForBinding,
  type ScheduledControlPlaneJob,
} from './scheduled-control-plane.catalogue';

const credentials = new WeakMap<object, string>();
const ingress = new WeakMap<object, string>();

export function scheduledJobForContext(context: ExecutionContext) {
  if (typeof context.getType !== 'function' || context.getType() !== 'http')
    return undefined;
  const binding = requestBinding(
    context.getClass(),
    context.getHandler(),
    undefined,
  );
  return binding === null ? undefined : scheduledJobForBinding(binding);
}

/** Called only after CronSecretGuard's unchanged constant-time bearer check. */
export function attestScheduledCredential(context: ExecutionContext): void {
  const job = scheduledJobForContext(context);
  if (job)
    credentials.set(context.switchToHttp().getRequest<object>(), job.operation);
}

export function scheduledOperationDisabled(): never {
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not available in this release.',
  );
}

/** No positive cache: verify the installed source's original policy bytes on each run. */
export function assertScheduledAdmission(
  boot: ReleaseAuthorityBootSource,
  job: ScheduledControlPlaneJob,
): string {
  const declaration = RELEASE_CATALOGUE_ENTRIES.find(
    (entry) => entry.binding === `GET ${job.path}`,
  );
  const binding =
    CONTROL_PLANE_V3_PREREQUISITE_BINDINGS[`control-plane:${job.operation}`];
  if (
    !binding ||
    declaration?.scheduled_control_plane?.purpose !== binding[0] ||
    declaration.scheduled_control_plane.extra_authority !== binding[1] ||
    declaration.scheduled_control_plane.item_idempotency !== job.idempotency
  )
    return scheduledOperationDisabled();
  if (
    !declaration ||
    declaration.catalogue_operation_id !== job.operation ||
    declaration.operation_class !== 'SCHEDULED_JOB' ||
    declaration.scope_kind !== 'CONTROL_PLANE' ||
    declaration.effect_bound !== job.bound ||
    declaration.scheduled_control_plane?.period_seconds !== job.periodSeconds
  )
    return scheduledOperationDisabled();
  const verdict = verifyInstalledBootPolicy(
    boot.policy_bytes,
    boot.anchor_digest,
    boot.observation,
  );
  if (
    !verdict.ok ||
    (verdict.policy.schema !== BOOT_POLICY_V3_SCHEMA &&
      verdict.policy.schema !== 'brightpath.release-boot-policy.v4') ||
    !boot.target ||
    !boot.catalogue ||
    !boot.artifact_manifest_digest ||
    !boot.catalogue.ids.has(`backend:GET ${job.path}`) ||
    !verdict.policy.control_plane_operations.includes(
      `control-plane:${job.operation}`,
    )
  )
    return scheduledOperationDisabled();
  return deploymentTargetKey(boot.target);
}

export function admitScheduledIngress(
  boot: ReleaseAuthorityBootSource,
  context: ExecutionContext,
): boolean {
  const job = scheduledJobForContext(context);
  if (!job) return false;
  assertScheduledAdmission(boot, job);
  ingress.set(context.switchToHttp().getRequest<object>(), job.operation);
  return true;
}

/** Both attestations are private server memory, never request properties. */
export function scheduledRequestAdmitted(context: ExecutionContext): boolean {
  const job = scheduledJobForContext(context);
  if (!job) return false;
  const request = context.switchToHttp().getRequest<object>();
  return (
    ingress.get(request) === job.operation &&
    credentials.get(request) === job.operation
  );
}
