import { createHash } from 'crypto';
import {
  CreateEvidenceHoldDto,
  EvidenceHoldResponseDto,
} from './dto/evidence-hold.dto';

export const EVIDENCE_HOLD_EXPIRY_INVALID = 'EVIDENCE_HOLD_EXPIRY_INVALID';

/**
 * Explicit expiry: a legal hold has no hold_until; a time-limited hold must name a
 * future instant. Returns the refusal code, or null when the expiry is stated.
 */
export function evidenceHoldExpiryError(
  dto: CreateEvidenceHoldDto,
  now: Date,
): string | null {
  if (dto.hold_kind === 'legal_hold') {
    return dto.hold_until ? EVIDENCE_HOLD_EXPIRY_INVALID : null;
  }
  if (!dto.hold_until) return EVIDENCE_HOLD_EXPIRY_INVALID;
  return new Date(dto.hold_until) > now ? null : EVIDENCE_HOLD_EXPIRY_INVALID;
}

/** Binds an intent id to its exact request, so a replay with other content is refused. */
export function evidenceHoldDigest(dto: CreateEvidenceHoldDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.conversation_id,
        dto.message_id,
        dto.purpose,
        dto.hold_kind,
        dto.hold_until ?? null,
      ]),
    )
    .digest('hex');
}

export function evidenceContentDigest(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

export interface EvidenceHoldRow {
  id: string;
  message_id: string;
  purpose: string;
  hold_kind: string;
  hold_until: Date | null;
  created_at: Date;
}

export function toEvidenceHoldResponse(
  row: EvidenceHoldRow,
): EvidenceHoldResponseDto {
  return {
    id: row.id,
    message_id: row.message_id,
    purpose: row.purpose,
    hold_kind: row.hold_kind,
    hold_until: row.hold_until,
    created_at: row.created_at,
  };
}
