/**
 * FR-010 / FR-006 / US-60.4: explains whether a hearing may be finalized.
 *
 * Mirrors the backend gate (conduct-hearing-binding.policy.ts and
 * conduct-hearing-finding.policy.ts) so the Finalize button can stay off with
 * the reason shown. The backend remains authoritative: a "ready" result only
 * lets the user ask; the backend still refuses with a gate code if anything is
 * missing. Unknown status is never ready (deny by default).
 */
import type {
  HearingFairProcessStatus,
  HearingPartyRole,
  HearingReceiptKind,
} from '@/lib/api/disciplinary/conduct';
import { COPY, FINALIZE_BLOCKED } from './conduct-copy';

export type FairProcessItemId =
  | 'notice'
  | 'response'
  | 'advocate'
  | 'accommodation'
  | 'allegations';

export interface FairProcessItem {
  id: FairProcessItemId;
  label: string;
  met: boolean;
  /** True when an approved exception, not a receipt, satisfies the item. */
  byException: boolean;
  blockedText: string;
}

export interface FairProcessReadiness {
  ready: boolean;
  items: FairProcessItem[];
  /** The first reason Finalize is off, or the ready sentence. */
  reason: string;
}

export function evaluateFairProcess(
  status: HearingFairProcessStatus | null | undefined,
): FairProcessReadiness {
  if (!status) {
    return { ready: false, items: [], reason: COPY.finalizeUnknown };
  }
  const receipts = status.receipts;
  const has = (kind: HearingReceiptKind, role?: HearingPartyRole): boolean =>
    receipts.some(
      (r) => r.receipt_kind === kind && (role === undefined || r.party_role === role),
    );

  // Only accessible notice delivered on or before the hearing day counts.
  const notice = receipts.some(
    (r) =>
      r.receipt_kind === 'notice_delivered' &&
      r.accessible === true &&
      r.delivered_on !== null &&
      r.delivered_on <= status.hearing_date,
  );
  // Present, or recorded absent after accessible notice. Never inferred.
  const response =
    notice &&
    (has('participant_present', 'learner') || has('absence_recorded', 'learner'));
  const advocate = has('participant_present', 'advocate');
  const accommodationOk =
    !has('accommodation_required') || has('accommodation_provided');
  const allegationsOk =
    status.allegations_total === 0 ||
    status.allegations_decided >= status.allegations_total;
  const exception =
    typeof status.approved_exception_id === 'string' &&
    status.approved_exception_id.trim() !== '';

  const items: FairProcessItem[] = [
    {
      id: 'notice',
      label: 'Accessible notice delivered on or before the hearing day',
      met: notice || exception,
      byException: !notice && exception,
      blockedText: FINALIZE_BLOCKED.notice,
    },
    {
      id: 'response',
      label: 'Learner had a real chance to respond (present, or absence recorded after notice)',
      met: response || exception,
      byException: !response && exception,
      blockedText: FINALIZE_BLOCKED.response,
    },
    {
      id: 'advocate',
      label: 'Authorised advocate present',
      met: advocate || exception,
      byException: !advocate && exception,
      blockedText: FINALIZE_BLOCKED.advocate,
    },
    {
      // An exception never waives a required accommodation (backend rule).
      id: 'accommodation',
      label: 'Required accommodation provided (or none required)',
      met: accommodationOk,
      byException: false,
      blockedText: FINALIZE_BLOCKED.accommodation,
    },
    {
      id: 'allegations',
      label: 'Every allegation has its own reasoned decision',
      met: allegationsOk,
      byException: false,
      blockedText: FINALIZE_BLOCKED.allegations,
    },
  ];

  if (status.is_final) {
    return { ready: false, items, reason: COPY.finalizeFinal };
  }
  const firstMissing = items.find((item) => !item.met);
  if (firstMissing) {
    return { ready: false, items, reason: firstMissing.blockedText };
  }
  return { ready: true, items, reason: COPY.finalizeReady };
}
