import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The lineage a conversion creates. It carries ids and the new application's state only. */
export interface AdmissionsLeadConversionView {
  id: string;
  lead_id: string;
  application_id: string;
  application_state: 'DRAFT';
  created_at: Date;
}

interface StoredConversion {
  id: string;
  lead_id: string;
  application_id: string;
  created_at: Date;
}

export function toConversionView(
  row: StoredConversion,
): AdmissionsLeadConversionView {
  return {
    id: row.id,
    lead_id: row.lead_id,
    application_id: row.application_id,
    application_state: 'DRAFT',
    created_at: row.created_at,
  };
}

/** A replayed intent must name the same lead; otherwise the key was reused. */
export function conversionReplayOrConflict(
  row: StoredConversion,
  leadId: string,
): AdmissionsLeadConversionView {
  if (row.lead_id !== leadId) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different conversion.',
    );
  }
  return toConversionView(row);
}

export function leadNotApproved(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_LEAD_NOT_APPROVED,
    'The lead has no current approval for an application.',
  );
}
