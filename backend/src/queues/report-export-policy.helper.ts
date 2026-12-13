import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * INV-STORAGE-056 / OWNER-EXPORT-001: no approved profile enables queued
 * report-card delivery. Neither a development runtime nor caller-supplied
 * tenant/school fields constitute export authority. Refuse before generation
 * and again at every legacy signing boundary. A future admission must supply
 * server-derived current tenant, school, actor and resource authority; it must
 * not turn this into an environment or queue-payload bypass.
 */
export function assertReportExportAdmitted(): void {
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled.',
  );
}
