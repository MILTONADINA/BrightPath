import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Guard a client-supplied storage object key against path traversal and
 * cross-tenant escape.
 *
 * Storage keys are forward-slash strings (not OS paths), so a string check is
 * the correct, portable defense — DO NOT use Node `path` here, it would mangle
 * forward-slash keys on Windows.
 *
 * A prefix check alone is unsafe: `tenantA/../tenantB/secret.pdf` STARTS WITH
 * `tenantA/` (passes a naive `startsWith`) but normalizes to another tenant's
 * object. We therefore hard-reject any `..` segment, a leading `/`, backslashes
 * and NUL bytes BEFORE applying the tenant-prefix check. A normalized key that
 * still begins with `${tenantId}/` is safe.
 */
export function assertSafeTenantPath(path: string, tenantId: string): void {
  if (
    typeof path !== 'string' ||
    path.length === 0 ||
    path.includes('..') ||
    path.startsWith('/') ||
    path.includes('\\') ||
    path.includes('\0')
  ) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Invalid file path',
      { path },
    );
  }

  if (!path.startsWith(`${tenantId}/`)) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'File path does not belong to your tenant',
    );
  }
}
