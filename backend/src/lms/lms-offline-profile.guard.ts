import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  LmsOfflineOperation,
  LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { lmsOfflineActor } from './lms-offline-actor';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';

export const LMS_OFFLINE_OPERATION_KEY = 'lmsOfflineOperation';

/** Declares the closed-catalogue operation id a route serves. */
export const LmsOfflineOperationId = (operationId: LmsOfflineOperation) =>
  SetMetadata(LMS_OFFLINE_OPERATION_KEY, operationId);

/**
 * Denies every LMS offline route whose operation the active profile does not
 * admit, before any domain read (O-53-4: byte-identical 404
 * RELEASE.OPERATION.DISABLED). Runs after SupabaseGuard so the denial is
 * attributable; fails closed when a route declares no operation. The audit
 * fact carries the operation id only, never request data.
 */
@Injectable()
export class LmsOfflineProfileGuard implements CanActivate {
  private readonly logger = new Logger(LmsOfflineProfileGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<
      LmsOfflineOperation | undefined
    >(LMS_OFFLINE_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (operationId && this.profile.enabledOperations.has(operationId)) {
      return true;
    }
    const operation = operationId ?? 'undeclared';
    const actor = lmsOfflineActor(context.switchToHttp().getRequest());
    this.audit.log({
      tenantId: actor.tenantId,
      userId: actor.actorId,
      action: 'READ',
      resourceType: 'LmsOfflineOperation',
      changes: { scope: 'profile_denied', operation },
    });
    this.logger.warn(`LMS offline operation not admitted: ${operation}`);
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      message: 'This operation is not enabled by the active release profile.',
    });
  }
}
