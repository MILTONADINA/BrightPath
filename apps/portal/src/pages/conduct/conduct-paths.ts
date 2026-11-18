/**
 * Conduct workspace routes and non-component helpers (kept out of .tsx files
 * so react-refresh only sees component exports there).
 */
import type {
  ConductCaseSummary,
  HearingPartyRole,
  HearingReceiptKind,
  RecordHearingReceiptInput,
} from '@/lib/api/disciplinary/conduct';

export const CONDUCT_CASES_PATH = '/admin/conduct/cases';
export const CONDUCT_HEARINGS_PATH = '/admin/conduct/hearings';

export function conductCaseHref(
  row: Pick<ConductCaseSummary, 'incident_id' | 'allegation_id'>,
): string {
  const base = `${CONDUCT_CASES_PATH}/${encodeURIComponent(row.incident_id)}`;
  return row.allegation_id
    ? `${base}?allegation=${encodeURIComponent(row.allegation_id)}`
    : base;
}

export function hearingSchedulerHref(hearingId: string, incidentId: string): string {
  return `${CONDUCT_HEARINGS_PATH}/${encodeURIComponent(hearingId)}?case=${encodeURIComponent(incidentId)}`;
}

/** Receipt kinds that name a party (backend assertHearingReceiptShape). */
export const PARTY_RECEIPT_KINDS: readonly HearingReceiptKind[] = [
  'participant_present',
  'absence_recorded',
];

/**
 * Builds the receipt body the backend DTO accepts (it forbids unknown fields):
 * a party only for presence/absence, accessibility and day only for notice.
 */
export function buildReceiptInput(
  intentId: string,
  kind: HearingReceiptKind,
  party: HearingPartyRole | '',
  accessible: boolean,
  deliveredOn: string,
): RecordHearingReceiptInput {
  const input: RecordHearingReceiptInput = { intent_id: intentId, receipt_kind: kind };
  if (PARTY_RECEIPT_KINDS.includes(kind) && party !== '') input.party_role = party;
  if (kind === 'notice_delivered') {
    input.accessible = accessible;
    if (deliveredOn !== '') input.delivered_on = deliveredOn;
  }
  return input;
}

export const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;
