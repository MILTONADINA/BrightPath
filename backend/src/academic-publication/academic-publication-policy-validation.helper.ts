import { HttpException } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';

export function assertV1(values: AcademicPublicationPolicyDraftDto): void {
  if (
    values.moderation_required ||
    values.appeal_enabled ||
    values.appeal_window_days !== null ||
    values.appeal_evidence_minimum !== null
  ) {
    throw new DomainException(
      ErrorCode.ACADEMIC_POLICY_STAGE_UNAVAILABLE_V1,
      'Moderation and appeal are unavailable in v1 (D3, O-7)',
    );
  }
}

const STALE =
  'The policy changed or is already signed or superseded; reload before retrying';
export function conflict(message = STALE): DomainException {
  return new DomainException(ErrorCode.ACADEMIC_POLICY_CONFLICT, message);
}

export function refuseBeforeCommit(error: unknown): never {
  if (error instanceof HttpException && error.getStatus() < 500)
    Object.assign(error, { provenNoEffect: true });
  throw error;
}
