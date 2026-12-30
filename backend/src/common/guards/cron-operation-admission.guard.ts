import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { isReleaseRestrictedRuntime } from './release-admission.guard';
import {
  scheduledJobForContext,
  scheduledOperationDisabled,
  scheduledRequestAdmitted,
} from '../../release-authority/scheduled-control-plane-admission.helper';

/**
 * FR-006 (feature 95): every cron/HTTP trigger names a catalogued operation and
 * is denied, BEFORE any claim or read, when the active profile does not admit
 * it. The denial is the registered `RELEASE.OPERATION.DISABLED` (404, O-53-4).
 *
 * FIRST_SCHOOL_PORTAL_V1 admits only the list-A trigger (the job drain, which
 * carries the single-provider e-mail and learner-batch work); payment-cleanup,
 * subscription-lifecycle, file-purge and event-feed-retention are denied
 * (BP-RELEASE-AC-001). Like ReleaseAdmissionGuard this applies in a
 * release-restricted runtime and has no environment switch that can widen it.
 * A route using this guard without declaring its operation is refused.
 */
export const CRON_OPERATIONS = [
  'job-drain',
  'payment-cleanup',
  'subscription-lifecycle',
  'file-purge',
  'event-feed-retention',
  'job-schedule-tick',
  'job-retention-purge',
  'job-effect-reconcile',
] as const;
export type CronOperationId = (typeof CRON_OPERATIONS)[number];

export const RESTRICTED_PROFILE_CRON_OPERATIONS: readonly CronOperationId[] = [
  'job-drain',
];

export const CRON_OPERATION_KEY = 'bp:cron-operation';

export const CronOperation = (operation: CronOperationId) =>
  SetMetadata(CRON_OPERATION_KEY, operation);

export function isCronOperationAdmitted(
  operation: string | undefined,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (
    !operation ||
    !(CRON_OPERATIONS as readonly string[]).includes(operation)
  ) {
    return false;
  }
  if (!isReleaseRestrictedRuntime(env)) return true;
  return (RESTRICTED_PROFILE_CRON_OPERATIONS as readonly string[]).includes(
    operation,
  );
}

@Injectable()
export class CronOperationAdmissionGuard implements CanActivate {
  private readonly logger = new Logger(CronOperationAdmissionGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (scheduledRequestAdmitted(context)) return true;
    if (
      scheduledJobForContext(context) &&
      isReleaseRestrictedRuntime(process.env)
    )
      return scheduledOperationDisabled();
    const operation = this.reflector.getAllAndOverride<string | undefined>(
      CRON_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isCronOperationAdmitted(operation)) return true;
    this.logger.warn(
      `Cron operation denied by profile: ${operation ?? 'undeclared'}`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled in the active release profile.',
    );
  }
}
