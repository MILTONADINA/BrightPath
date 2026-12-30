import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  DURABLE_PROCESS_ADMISSION_PROFILE,
  DURABLE_PROCESS_COMPILED_PROFILE,
  type DurableProcessAdmissionProfile,
  type DurableProcessGatedOperation,
  isDurableProcessOperationAdmitted,
} from './durable-process-operations';

export const DURABLE_PROCESS_OPERATION_KEY = 'durableProcessOperation';

/** Marks a handler as one profile-gated feature 15 operation (FR-018). */
export const DurableProcessOperation = (
  operation: DurableProcessGatedOperation,
) => SetMetadata(DURABLE_PROCESS_OPERATION_KEY, operation);

/** The single registered disabled-operation response; carries the id only. */
export function durableProcessOperationDisabled(
  operation: string | null,
): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled in the active release profile.',
    operation ? { catalogue_operation_id: operation } : undefined,
  );
}

/**
 * FR-018 release-admission guard for file, announcement and message routes.
 * Mirrors FilesUseProfileGuard: it must be the FIRST guard on the controller
 * so a compiled-but-not-enabled operation is refused before SupabaseGuard,
 * RolesGuard (role-row reads), the global IdempotencyInterceptor (key
 * reservation) or the service touch any record. A handler without an
 * operation id is refused as well: omission is never an implicit admission.
 */
@Injectable()
export class DurableProcessAdmissionGuard implements CanActivate {
  private readonly logger = new Logger(DurableProcessAdmissionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(DURABLE_PROCESS_ADMISSION_PROFILE)
    private readonly profile: DurableProcessAdmissionProfile = DURABLE_PROCESS_COMPILED_PROFILE,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<string | undefined>(
      DURABLE_PROCESS_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!operation) {
      this.logger.warn(
        'Durable-process route without an operation gate refused',
      );
      throw durableProcessOperationDisabled(null);
    }
    if (
      !isDurableProcessOperationAdmitted(
        operation,
        this.profile ?? DURABLE_PROCESS_COMPILED_PROFILE,
      )
    ) {
      throw durableProcessOperationDisabled(operation);
    }
    return true;
  }
}
