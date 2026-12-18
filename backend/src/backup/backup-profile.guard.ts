import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { backupRowActivatable } from './backup-applicability';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { releaseTermAdmits } from '../release-authority/runtime-operation-admission.helper';

/** Closed catalogue of the tenant-facing /backup/* operation ids. */
export type BackupOperationId =
  'backup.status' | 'backup.export' | 'backup.restore';

/**
 * Feature 81 FR-003 / O-81-1 (DECIDED): tenant-facing /backup/* operations
 * admitted by the active release profile. FIRST_SCHOOL_PORTAL_V1 admits none
 * (OWNER-EXPORT-FILE-SUCCESSORS: no exports or tenant-facing backup routes in
 * release 1). A later profile may list them only with an OWNER-EXPORT-001
 * purpose, limits, expiry and audit. A code-level profile constant, never an
 * environment switch.
 */
export const ENABLED_BACKUP_OPERATIONS: ReadonlySet<BackupOperationId> =
  new Set<BackupOperationId>();

export const BACKUP_OPERATION_KEY = 'backupOperation';

/** Declares the closed-catalogue operation id a /backup route serves. */
export const BackupOperation = (operationId: BackupOperationId) =>
  SetMetadata(BACKUP_OPERATION_KEY, operationId);

/**
 * Answers the registered disabled-operation response (O-53-4: 404
 * RELEASE.OPERATION.DISABLED) before any role check or domain read for every
 * /backup route the profile does not admit. Fails closed on an undeclared
 * operation. The log line carries the operation id only.
 */
@Injectable()
export class BackupProfileGuard implements CanActivate {
  private readonly logger = new Logger(BackupProfileGuard.name);

  /**
   * Development/test legacy term only (INV-AUTHZ-190); overridable only by a
   * subclass. A release-restricted runtime reads the request's ADR-007 decision.
   */
  protected readonly admitted: ReadonlySet<string> = ENABLED_BACKUP_OPERATIONS;

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      BACKUP_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    // INV-AUTHZ-190: the single runtime admission term, then, in a
    // release-restricted runtime, the deny-only register term (no registered
    // row: refused), as AcademicCatalogueOperationGuard does.
    if (
      operationId &&
      releaseTermAdmits(context, () => this.admitted.has(operationId)) &&
      (!isReleaseRestrictedRuntime(process.env) ||
        backupRowActivatable(operationId))
    ) {
      return true;
    }
    this.logger.warn(
      `Backup operation not admitted by release profile: ${operationId ?? 'undeclared'}`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}
