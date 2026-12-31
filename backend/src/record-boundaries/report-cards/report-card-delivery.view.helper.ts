import type {
  DeliveryObservationDto,
  DeliveryPolicyDraftDto,
  DeliveryPolicyVersionDto,
} from './dto/report-card-delivery.dto';

interface DraftRow {
  id: string;
  organization_id: string;
  channels: string[];
  recipient_relationships: string[];
  effective_from: Date;
  effective_to: Date | null;
  prepared_by: string;
}

/** Explicit projections: digests, intents and tenant ids never leave. */
export function draftView(row: DraftRow): DeliveryPolicyDraftDto {
  return {
    id: row.id,
    school_id: row.organization_id,
    channels: row.channels,
    recipient_relationships: row.recipient_relationships,
    effective_from: row.effective_from.toISOString(),
    effective_to: row.effective_to?.toISOString() ?? null,
    prepared_by: row.prepared_by,
  };
}

export function versionView(
  row: DraftRow & { version_no: number; published_by: string },
): DeliveryPolicyVersionDto {
  return {
    ...draftView(row),
    version_no: row.version_no,
    published_by: row.published_by,
  };
}

export function observationView(row: {
  id: string;
  issue_id: string;
  channel: string;
  state: string;
  failure_code: string | null;
  recorded_at: Date;
}): DeliveryObservationDto {
  return {
    id: row.id,
    issue_id: row.issue_id,
    channel: row.channel,
    state: row.state,
    failure_code: row.failure_code,
    recorded_at: row.recorded_at.toISOString(),
  };
}
