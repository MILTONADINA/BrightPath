import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FILE_ISSUANCE_ADMITTED_OPERATIONS,
  FileIssuanceCapability,
} from '../common/capabilities/file-issuance.capabilities';

export const FILE_ISSUANCE_OPERATION_KEY = 'fileIssuanceOperation';

/**
 * A compiled-but-unadmitted file or issuance operation answers the single
 * registered 404 RELEASE.OPERATION.DISABLED before any domain read (O-53-4).
 * Release 1 admits none (OWNER-FILE-001, OWNER-EXPORT-001); no feature flag or
 * environment variable can admit one.
 */
@Injectable()
export class FileIssuanceAdmissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  /** The admitted-operation set; empty in release 1. */
  protected admitted(): ReadonlySet<FileIssuanceCapability> {
    return FILE_ISSUANCE_ADMITTED_OPERATIONS;
  }

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.get<FileIssuanceCapability | undefined>(
      FILE_ISSUANCE_OPERATION_KEY,
      context.getHandler(),
    );
    if (operation && this.admitted().has(operation)) return true;
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled.',
    );
  }
}

/** Name the catalogue operation of a handler and gate it on admission. */
export const FileIssuanceOperation = (operation: FileIssuanceCapability) =>
  applyDecorators(
    SetMetadata(FILE_ISSUANCE_OPERATION_KEY, operation),
    UseGuards(FileIssuanceAdmissionGuard),
  );
