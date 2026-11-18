import { createHash } from 'node:crypto';
import {
  unreconciledAgeSeconds,
  type SupportHandoffState,
} from '../common/graph-ux-journeys-policy-helper';
import type {
  UxJourneysCreateSupportHandoffDto,
  UxJourneysSupportHandoffDto,
} from './dto/ux-journeys-support-handoff.dto';

/** The stored row shape this feature reads (support_handoffs). */
export interface SupportHandoffRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  opened_by: string;
  subject_kind: string;
  subject_ref: string;
  minimum_data_ref: string;
  state: string;
  intent_id: string;
  request_digest: string;
  version: number;
  opened_at: Date;
  reconciled_at: Date | null;
}

/** Semantic digest bound to the intent: same intent, same request. */
export function supportHandoffDigest(
  dto: UxJourneysCreateSupportHandoffDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        'support.handoff.create',
        dto.organization_id,
        dto.subject_kind,
        dto.subject_ref,
        dto.minimum_data_ref,
      ]),
    )
    .digest('hex');
}

export function toSupportHandoffDto(
  row: SupportHandoffRow,
  nowMs: number,
): UxJourneysSupportHandoffDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    subject_kind: row.subject_kind,
    subject_ref: row.subject_ref,
    minimum_data_ref: row.minimum_data_ref,
    state: row.state,
    version: row.version,
    intent_id: row.intent_id,
    opened_by: row.opened_by,
    opened_at: row.opened_at,
    reconciled_at: row.reconciled_at,
    unreconciled_age_seconds: unreconciledAgeSeconds(
      row.state as SupportHandoffState,
      row.opened_at.getTime(),
      nowMs,
    ),
  };
}
