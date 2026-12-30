import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { tenantHash } from '../../common/graph-workflow-account-release-recovery-policy-helper';
import { CATALOGUE_OPERATION_KEY } from './release-operation.decorator';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
} from './release-operation-catalogue';
import { feature93Metrics } from './release-operation-metrics.helper';
import { scheduledRequestAdmitted } from '../../release-authority/scheduled-control-plane-admission.helper';

/**
 * Feature 93 per-operation admission (FR-002, FR-003, US-93.2).
 *
 * Runs in every runtime, not only production-like ones: a checked-in
 * prototype handler is unreachable in dev/test too. An unadmitted operation
 * answers the registered 404 RELEASE.OPERATION.DISABLED (O-53-4) before any
 * domain read. ReleaseAdmissionGuard stays the blanket production containment
 * (FR-004); this guard never relaxes it. There is no environment switch.
 */
@Injectable()
export class ReleaseOperationGuard implements CanActivate {
  private readonly logger = new Logger(ReleaseOperationGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (scheduledRequestAdmitted(context)) return true;
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      CATALOGUE_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    // A handler under this guard with no binding is itself unavailable.
    const decision = operationId
      ? admitOperation(operationId, ACTIVE_RELEASE_PROFILE)
      : { admitted: false, refusals: ['NOT_CATALOGUED'] };
    if (decision.admitted) return true;

    feature93Metrics.release_operation_denied_total += 1;
    const req = context.switchToHttp().getRequest<Request>();
    this.logger.warn(
      `release operation denied op=${operationId ?? 'unbound'} tenant_hash=${tenantHash(req.user?.tenant_id)} reasons=${decision.refusals.join(',')}`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available.',
    );
  }
}
