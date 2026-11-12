import { createHash } from 'node:crypto';
import type { AuditLogParams } from '../audit/audit-log.types';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { HoldDto, PlaceHoldDto } from './dto/safeguarding.dto';

/** The stored hold fields the service reads. */
export interface HoldRow {
  id: string;
  purpose: string;
  retention_authority_ref: string;
  legal_hold: boolean;
  state: string;
  request_digest: string;
  placed_at: Date;
  released_at: Date | null;
  /** Null unless set from an approved retention value (FR-005; never invented). */
  expires_at: Date | null;
}

/** Digest of the placement content; a replay with other content is a conflict. */
export function holdRequestDigest(caseId: string, dto: PlaceHoldDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        caseId,
        dto.purpose,
        dto.retention_authority_ref,
        dto.legal_hold ?? false,
      ]),
    )
    .digest('hex');
}

/** The projection a caller sees: the closed purpose code and the state, no content. */
export function toHoldDto(row: HoldRow): HoldDto {
  return {
    id: row.id,
    purpose: row.purpose,
    retention_authority_ref: row.retention_authority_ref,
    legal_hold: row.legal_hold,
    state: row.state,
    placed_at: row.placed_at.toISOString(),
    released_at: row.released_at ? row.released_at.toISOString() : null,
    expires_at: row.expires_at ? row.expires_at.toISOString() : null,
  };
}

/** A legal hold blocks release until the owner defines the lifting authority. */
export function legalHoldActive(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    'A legal hold is active; the safeguarding evidence cannot be released.',
  );
}

/** Missing or foreign hold: the same existence-hiding 404 as a case. */
export function holdNotFound(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_CASE_NOT_FOUND,
    'Counseling case not found.',
  );
}

/** A concurrent release changed the hold between read and write. */
export function holdStateChanged(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_VERSION_CONFLICT,
    'The safeguarding hold changed; nothing was written.',
  );
}

/**
 * The audit row of a hold read or write (FR-008): category safeguarding, the
 * scope class and the purpose (capability id or internal purpose). No purpose
 * code of the hold, no authority reference, no case or learner identifier.
 */
export function holdAudit(
  tenantId: string,
  userId: string | null,
  action: AuditLogParams['action'],
  scope: string,
  purpose: string,
): AuditLogParams {
  return {
    tenantId,
    userId,
    action,
    resourceType: 'CounselingSafeguardingHold',
    changes: counselingAuditFact({ category: 'safeguarding', scope, purpose }),
  };
}
