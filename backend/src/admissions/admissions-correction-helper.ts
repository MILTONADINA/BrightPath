import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CorrectApplicationDto } from './dto/correct-application.dto';

export interface CorrectionView {
  id: string;
  application_id: string;
  correction_version: number;
  base_version: number;
  correction_kind: string;
  reason: string;
  intent_id: string;
  created_at: Date;
}

export interface StoredCorrection extends CorrectionView {
  organization_id: string;
}

export function notFound(): DomainException {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Application not found.',
  );
}

export function staleBase(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE,
    'The application changed; reload before correcting it.',
  );
}

export function dependentOfferActive(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_CORRECTION_DEPENDENT_OFFER_ACTIVE,
    'An issued offer depends on this application; revalidate the offer before correcting it.',
  );
}

export function toView(row: StoredCorrection): CorrectionView {
  return {
    id: row.id,
    application_id: row.application_id,
    correction_version: row.correction_version,
    base_version: row.base_version,
    correction_kind: row.correction_kind,
    reason: row.reason,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

/** A replay returns the original correction only for the same application, school and body. */
export function correctionReplayOrConflict(
  row: StoredCorrection,
  applicationId: string,
  dto: CorrectApplicationDto,
): CorrectionView {
  const same =
    row.application_id === applicationId &&
    row.organization_id === dto.organization_id &&
    row.base_version === dto.base_version &&
    row.correction_kind === dto.correction_kind &&
    row.reason === dto.reason;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different correction.',
    );
  }
  return toView(row);
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
