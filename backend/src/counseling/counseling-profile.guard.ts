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

/**
 * Denies every counseling route whose operation the active release profile
 * does not admit, before any domain read. Fails closed: a controller without a
 * declared operation id is treated as disabled. The denial body carries the
 * operation id only, never learner or case identifiers.
 */
@Injectable()
export class CounselingProfileGuard implements CanActivate {
  private readonly logger = new Logger(CounselingProfileGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      COUNSELING_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (operationId && ENABLED_COUNSELING_OPERATIONS.has(operationId)) {
      return true;
    }
    this.logger.warn(
      `Counseling operation not admitted by release profile: ${operationId ?? 'undeclared'}`,
    );
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      message: 'This operation is not enabled by the active release profile.',
    });
  }
}
