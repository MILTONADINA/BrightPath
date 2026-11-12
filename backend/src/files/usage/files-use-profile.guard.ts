import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FILES_USE_OPERATION_PROFILE,
  FilesUseOperation,
  FilesUseOperationProfile,
} from '../../common/capabilities/durable-process-files-use.capabilities';

export const FILES_USE_OPERATION_KEY = 'filesUseOperation';

/** Marks a handler as one files-use operation for the profile gate. */
export const FilesUseOperationGate = (operation: FilesUseOperation) =>
  SetMetadata(FILES_USE_OPERATION_KEY, operation);

/**
 * Throw the single registered disabled-operation response unless the active
 * profile admits `operation`. Called by the guard (before any domain read or
 * claim) AND again by each service entry point, so a future caller that
 * forgets the guard still cannot run a disabled operation (FR-018).
 */
export function assertFilesUseOperationEnabled(
  profile: FilesUseOperationProfile,
  operation: FilesUseOperation,
): void {
  if (profile[operation] === true) return;
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled in the active release profile.',
  );
}

/**
 * Release-admission gate for the files-use operations. While OWNER-FILE-001
 * holds every files-use operation is disabled; a handler without the gate
 * metadata is refused as well (fail closed, no implicit default).
 */
@Injectable()
export class FilesUseProfileGuard implements CanActivate {
  private readonly logger = new Logger(FilesUseProfileGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(FILES_USE_OPERATION_PROFILE)
    private readonly profile: FilesUseOperationProfile,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      FilesUseOperation | undefined
    >(FILES_USE_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (!operation) {
      this.logger.warn('Files-use route without an operation gate refused');
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not enabled in the active release profile.',
      );
    }
    assertFilesUseOperationEnabled(this.profile, operation);
    return true;
  }
}
