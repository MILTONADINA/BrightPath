import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { AdmissionsLeadFollowUpDto } from './dto/admissions-lead-staff.dto';

export interface AdmissionsLeadFollowUpView {
  id: string;
  lead_id: string;
  purpose: string;
  channel: string;
  disposition: string;
  assigned_owner_id: string;
  intent_id: string;
  lead_state: string;
  created_at: Date;
}

export interface StoredLeadFollowUp {
  id: string;
  organization_id: string;
  lead_id: string;
  purpose: string;
  channel: string;
  disposition: string;
  assigned_owner_id: string;
  intent_id: string;
  created_at: Date;
}

/** Dispositions after which no further contact may be recorded and the lead closes. */
export const LEAD_CLOSING_DISPOSITIONS: readonly string[] = [
  'WRONG_RECIPIENT',
  'OPT_OUT',
  'NOT_PURSUED',
];

export function toFollowUpView(
  row: StoredLeadFollowUp,
  leadState: string,
): AdmissionsLeadFollowUpView {
  return {
    id: row.id,
    lead_id: row.lead_id,
    purpose: row.purpose,
    channel: row.channel,
    disposition: row.disposition,
    assigned_owner_id: row.assigned_owner_id,
    intent_id: row.intent_id,
    lead_state: leadState,
    created_at: row.created_at,
  };
}

export function followUpIntentReused(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent was already used for a different follow-up.',
  );
}

/** A replayed intent must carry the same lead and the same attempt; otherwise it conflicts. */
export function followUpReplayOrConflict(
  row: StoredLeadFollowUp,
  leadId: string,
  dto: AdmissionsLeadFollowUpDto,
  leadState: string,
): AdmissionsLeadFollowUpView {
  const same =
    row.lead_id === leadId &&
    row.organization_id === dto.organization_id &&
    row.purpose === dto.purpose &&
    row.channel === dto.channel &&
    row.disposition === dto.disposition &&
    row.assigned_owner_id === dto.assigned_owner_id;
  if (!same) throw followUpIntentReused();
  return toFollowUpView(row, leadState);
}

/** A lead whose last disposition is an opt-out or wrong recipient takes no more contact. */
export function assertContactAllowed(lastDisposition: string | null): void {
  if (lastDisposition === 'OPT_OUT') {
    throw new DomainException(
      ErrorCode.ADMISSIONS_LEAD_OPTED_OUT,
      'The lead opted out; no further contact may be recorded.',
    );
  }
  if (lastDisposition === 'WRONG_RECIPIENT') {
    throw new DomainException(
      ErrorCode.ADMISSIONS_LEAD_WRONG_RECIPIENT,
      'The contact was recorded as the wrong recipient; no further contact may be recorded.',
    );
  }
}

export function followUpInvalid(message: string): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_LEAD_FOLLOWUP_INVALID,
    message,
  );
}

export function leadStateConflict(message: string): DomainException {
  return new DomainException(ErrorCode.ADMISSIONS_LEAD_STATE_CONFLICT, message);
}

/** The assigned owner must hold the follow-up capability in this school. */
export async function assertOwnerCanFollowUp(
  scope: AdmissionsSchoolScope,
  tenantId: string,
  ownerId: string,
  organizationId: string,
): Promise<void> {
  const holds = await scope.holds(
    tenantId,
    ownerId,
    organizationId,
    'admissions.lead_follow_up',
  );
  if (!holds) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_LEAD_OWNER_INVALID,
      'The assigned owner cannot follow up leads in this school.',
    );
  }
}
