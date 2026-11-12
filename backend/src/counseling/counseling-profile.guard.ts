import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { AuditService } from '../audit/audit.service';
import {
  categoryOfOperation,
  counselingAuditFact,
  COUNSELING_AUDIT_PURPOSE,
} from './counseling-audit-fact.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Counseling operations admitted by an accepted release profile (FR-009,
 * LB-06-F15). FIRST_SCHOOL_PORTAL_V1 admits none (LB-04: staff-only cohort
 * without counsellors), so this set is empty. It is a code-level profile
 * constant, not an environment switch: enabling a counseling operation is a
 * reviewed profile change, never a deploy-time flag.
 */
export const ENABLED_COUNSELING_OPERATIONS: ReadonlySet<string> =
  new Set<string>();

export const COUNSELING_OPERATION_KEY = 'counselingOperation';

/** Declares the closed-catalogue operation id a counseling controller serves. */
export const CounselingOperation = (operationId: string) =>
  SetMetadata(COUNSELING_OPERATION_KEY, operationId);

interface ProfileGuardRequest {
  user?: { sub?: string; tenant_id?: string };
}

/**
 * Denies every counseling route whose operation the active release profile
 * does not admit, before any domain read. Runs after SupabaseGuard so the
 * denial is attributable to the verified tenant and actor (FR-008). Fails
 * closed: a controller without a declared operation id is treated as disabled.
 * The audit fact and the log line carry the operation id and scope class only,
 * never learner, case or request-body data.
 */
@Injectable()
export class CounselingProfileGuard implements CanActivate {
  private readonly logger = new Logger(CounselingProfileGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      COUNSELING_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (operationId && ENABLED_COUNSELING_OPERATIONS.has(operationId)) {
      return true;
    }
    const operation = operationId ?? 'undeclared';
    const req = context.switchToHttp().getRequest<ProfileGuardRequest>();
    this.audit.log({
      tenantId: requireTenantId(req.user?.tenant_id),
      userId: requireActorId(req.user?.sub),
      action: 'READ',
      resourceType: 'CounselingOperation',
      changes: counselingAuditFact({
        category: categoryOfOperation(operation),
        scope: 'profile_denied',
        purpose: COUNSELING_AUDIT_PURPOSE.RELEASE_PROFILE,
        operation,
      }),
    });
    this.logger.warn(
      `Counseling operation not admitted by release profile: ${operation}`,
    );
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      message: 'This operation is not enabled by the active release profile.',
    });
  }
}
