import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-002 / SC-003: no mutable penalty, late switch or publish toggle is read or written
 * on the enabled path. The legacy wire fields stay accepted only in their inert values.
 */
export function assertNoMutablePolicyFields(dto: {
  allow_late_submission?: boolean;
  late_penalty_percent?: number;
  is_published?: boolean;
}): void {
  const offending: string[] = [];
  if (dto.allow_late_submission === true)
    offending.push('allow_late_submission');
  if (dto.late_penalty_percent != null) offending.push('late_penalty_percent');
  if (dto.is_published === true) offending.push('is_published');
  if (offending.length > 0) {
    throw new DomainException(
      ErrorCode.ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN,
      'Late work terms and publication are set through the publish and extension operations, not on the assignment.',
      { fields: offending },
    );
  }
}
