import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortExportPurpose } from './api-cohort-export.helper';
import type { CohortExportActor } from './cohort-export-ports';
import {
  buildMinimumDeliveryNotice,
  EXPORT_IRREVERSIBILITY_NOTICE,
  EXPORT_IRREVERSIBILITY_NOTICE_KEY,
  PROXY_CHUNK_BYTES,
  validatePhysicalIssueCustody,
  type MinimumDeliveryNotice,
  type PhysicalIssueCustody,
} from './cohort-export-retrieval.helper';
import type {
  CohortExportPhysicalIssueRequestDto,
  CohortExportRetrievalDto,
} from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT FR-016 (BP-EXPORT-RETRIEVE-001).
 *
 * Digital delivery carries ONLY a minimum notice plus the exact purpose-bound retrieval
 * capability. The capability is bounded by its explicitly accepted expiry and the proxy
 * chunk cutoff; nothing here claims remote recall of delivered bytes.
 */

/**
 * The only keys a minimum notice may carry: no learner, file name, bytes or path.
 * Kept in Array.prototype.sort() (UTF-16) order, because isMinimumNotice compares
 * it against the notice's sorted keys ('expiry_…' sorts before 'export_…').
 */
export const MINIMUM_NOTICE_KEYS = [
  'capability_expires_at',
  'expiry_statement',
  'export_id',
  'irreversibility_notice_key',
  'purpose',
] as const;

/** True only when the notice carries exactly the minimum keys (FR-016 guard). */
export function isMinimumNotice(notice: object): boolean {
  const keys = Object.keys(notice).sort();
  return (
    keys.length === MINIMUM_NOTICE_KEYS.length &&
    keys.every((k, i) => k === MINIMUM_NOTICE_KEYS[i])
  );
}

export interface DeliveredRetrievalInput {
  exportId: string;
  purpose: CohortExportPurpose;
  retrievalId: string;
  expiresAt: Date;
  artifactDigest: string;
}

/** POST /exports/:id/retrievals response: the capability plus its minimum notice. */
export function toDeliveredRetrievalDto(
  i: DeliveredRetrievalInput,
): CohortExportRetrievalDto {
  const notice: MinimumDeliveryNotice = buildMinimumDeliveryNotice(
    i.exportId,
    i.purpose,
    i.expiresAt,
  );
  if (!isMinimumNotice(notice)) {
    // Defensive: a notice that grew a field must never ship (fail closed).
    throw new Error('export delivery notice exceeds the minimum notice');
  }
  return {
    retrieval_id: i.retrievalId,
    grant_kind: 'PROXY',
    purpose: i.purpose,
    expires_at: i.expiresAt.toISOString(),
    cutoff_boundary: 'CHUNK',
    artifact_digest: i.artifactDigest,
    chunk_bytes: PROXY_CHUNK_BYTES,
    irreversibility_notice_key: EXPORT_IRREVERSIBILITY_NOTICE_KEY,
    irreversibility_notice: EXPORT_IRREVERSIBILITY_NOTICE,
    delivery_notice: notice,
  };
}

/**
 * FR-016 "a physical issue, WHEN ENABLED, retains the recipient and custody receipt".
 * No V1 release profile enables physical issue (OWNER-EXPORT-001 / successors: no
 * exports in release 1), and the feature Data Model names no custody table, so the
 * operation is DENY-BY-DEFAULT.
 *
 * OPEN QUESTION (feature 52, FR-016): which table retains the physical custody receipt,
 * which capability authorizes a hand-over, and whether the recipient must be a confirmed
 * export recipient. Until a spec row answers, this flag stays false.
 */
export const PHYSICAL_ISSUE_ENABLED = false;

export type PhysicalIssueDecision =
  | { ok: true; custody: PhysicalIssueCustody }
  | { ok: false; reason: 'DISABLED' | 'CUSTODY_INCOMPLETE' };

/** Pure decision: disabled first (no existence or validity signal), then custody. */
export function decidePhysicalIssue(
  actor: Pick<CohortExportActor, 'actorId'>,
  dto: Partial<CohortExportPhysicalIssueRequestDto>,
  enabled: boolean = PHYSICAL_ISSUE_ENABLED,
): PhysicalIssueDecision {
  if (!enabled) return { ok: false, reason: 'DISABLED' };
  const custody: Partial<PhysicalIssueCustody> = {
    recipient_id: dto.recipient_id,
    // The hand-over actor is server-derived, never client-supplied.
    handed_over_by: actor.actorId,
    handed_over_at: dto.handed_over_at,
    custody_receipt_ref: dto.custody_receipt_ref,
  };
  if (!validatePhysicalIssueCustody(custody)) {
    return { ok: false, reason: 'CUSTODY_INCOMPLETE' };
  }
  return { ok: true, custody };
}

/**
 * Controller entry for POST /exports/:id/physical-issues. Always refuses in V1 with the
 * registered disabled-operation response; the refusal is identical for every export id
 * so it reveals neither existence nor custody validity.
 */
export function refusePhysicalIssue(
  actor: Pick<CohortExportActor, 'actorId'>,
  dto: CohortExportPhysicalIssueRequestDto,
): never {
  const decision = decidePhysicalIssue(actor, dto);
  if (!decision.ok && decision.reason === 'CUSTODY_INCOMPLETE') {
    throw new BadRequestException('Custody receipt is incomplete');
  }
  // DISABLED, and also an accepted decision: no custody table exists to retain the
  // receipt, so even a valid custody record must not be accepted (fail closed).
  throw new DomainException(
    ErrorCode.EXPORT_PURPOSE_DISABLED,
    'Physical issue is not enabled',
  );
}
