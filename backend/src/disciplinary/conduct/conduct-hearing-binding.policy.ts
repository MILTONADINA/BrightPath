import { ConductGateError } from './conduct-errors';
import { assertFairProcessForFinding } from './conduct-hearing-finding.policy';

/**
 * FR-006 / US-60.4 (BP-BLUEPRINT-0739-001). A hearing is bound to its exact
 * local interval by recorded receipts: accessible notice delivered on or before
 * the hearing date, accommodation required and provided, and the recorded
 * presence or absence of the learner and advocate. Absence is only a recorded
 * fact (after accessible notice); it is never inferred as waiver.
 */
export type HearingReceiptKind =
  | 'notice_delivered'
  | 'accommodation_required'
  | 'accommodation_provided'
  | 'participant_present'
  | 'absence_recorded';

export type HearingPartyRole = 'learner' | 'advocate' | 'guardian';

export interface HearingReceiptFact {
  receiptKind: HearingReceiptKind;
  partyRole: HearingPartyRole | null;
  accessible: boolean;
  /** School-local calendar day (YYYY-MM-DD) the notice was delivered. */
  deliveredOn: string | null;
}

const PARTY_KINDS: readonly HearingReceiptKind[] = [
  'participant_present',
  'absence_recorded',
];

/** Refuse a receipt whose kind, party and delivery day do not fit together. */
export function assertHearingReceiptShape(input: {
  receiptKind: HearingReceiptKind;
  partyRole: HearingPartyRole | null;
  deliveredOn: string | null;
}): void {
  const needsParty = PARTY_KINDS.includes(input.receiptKind);
  if (needsParty !== (input.partyRole !== null)) {
    throw new ConductGateError(
      'RECEIPT_INVALID',
      'A hearing receipt names a party only for presence or absence',
    );
  }
  if (input.receiptKind === 'notice_delivered' && input.deliveredOn === null) {
    throw new ConductGateError(
      'RECEIPT_INVALID',
      'A notice receipt needs its delivery day',
    );
  }
}

/**
 * Refuse finalization of a hearing unless its receipts bind the fair process to
 * the hearing date. Only receipts that are accessible and delivered on or
 * before the hearing date count as notice.
 */
export function assertHearingBinding(
  hearingDate: string,
  facts: readonly HearingReceiptFact[],
): void {
  const has = (kind: HearingReceiptKind, role?: HearingPartyRole): boolean =>
    facts.some(
      (fact) =>
        fact.receiptKind === kind &&
        (role === undefined || fact.partyRole === role),
    );
  const notice = facts.some(
    (fact) =>
      fact.receiptKind === 'notice_delivered' &&
      fact.accessible &&
      fact.deliveredOn !== null &&
      fact.deliveredOn <= hearingDate,
  );
  const learnerPresent = has('participant_present', 'learner');
  const learnerAbsentRecorded = has('absence_recorded', 'learner');

  assertFairProcessForFinding({
    noticeDelivered: notice,
    accessibleNotice: notice,
    // The learner must be recorded as present, or recorded as absent after
    // accessible notice. Neither is inferred from silence.
    responseOpportunityGiven:
      notice && (learnerPresent || learnerAbsentRecorded),
    accommodationRequired: has('accommodation_required'),
    accommodationProvided: has('accommodation_provided'),
    advocatePresent: has('participant_present', 'advocate'),
    approvedExceptionId: null,
  });
}
