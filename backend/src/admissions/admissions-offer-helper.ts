import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { IssueOfferDto } from './dto/issue-offer.dto';

export interface OfferView {
  id: string;
  decision_id: string;
  application_id: string;
  offer_version: number;
  terms_version: string;
  expires_at: Date;
  local_deadline: Date;
  offer_state: string;
  intent_id: string;
  created_at: Date;
}

export interface StoredOffer extends OfferView {
  organization_id: string;
}

export function notFound(): DomainException {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Decision not found.',
  );
}

export function staleBase(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_OFFER_STALE_BASE,
    'The current offer changed; reload before issuing a new version.',
  );
}

export function toView(row: StoredOffer): OfferView {
  return {
    id: row.id,
    decision_id: row.decision_id,
    application_id: row.application_id,
    offer_version: row.offer_version,
    terms_version: row.terms_version,
    expires_at: row.expires_at,
    local_deadline: row.local_deadline,
    offer_state: row.offer_state,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

/** A replay returns the original offer only for the same decision, school and terms. */
export function offerReplayOrConflict(
  row: StoredOffer,
  decisionId: string,
  dto: IssueOfferDto,
): OfferView {
  const same =
    row.decision_id === decisionId &&
    row.organization_id === dto.organization_id &&
    row.terms_version === dto.terms_version;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different offer.',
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
