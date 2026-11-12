/**
 * Pure presentation rules for the transcript queue (feature 90).
 *
 * FR-014 / US-90.8: scope (interim | final) and authenticity (official | unofficial) are
 * two independent labels; completeness never implies authenticity and a seal never implies
 * finality. An unofficial view never shows a seal. FR-017: a delivery is only a delivery.
 * FR-020: a fee is an exact decimal string with its currency, never a Boolean or a float.
 */
import { format } from 'date-fns';
import type {
  TranscriptAuthenticity,
  TranscriptDeliveryRecord,
  TranscriptFeeObligation,
  TranscriptIssuanceRecord,
  TranscriptScope,
} from '@/lib/api/transcript-issuance';

export interface TranscriptLabelView {
  scope: TranscriptScope | null;
  authenticity: TranscriptAuthenticity | null;
  as_of: string | null;
  pending_results: string[];
  appealed_results: string[];
  omitted_results: string[];
  /** Only an official, server-issued transcript has an issuance; null otherwise. */
  issuance: { issuer_id: string; key_version: number; issued_at: string } | null;
  /** False when the source does not report pending/appealed/omitted results at all. */
  markers_reported: boolean;
}

export const SCOPE_TEXT: Record<TranscriptScope, string> = { interim: 'Interim', final: 'Final' };
export const AUTHENTICITY_TEXT: Record<TranscriptAuthenticity, string> = {
  official: 'Official',
  unofficial: 'Unofficial',
};

export function formatAsOf(asOf: string): string {
  const date = new Date(asOf);
  return Number.isNaN(date.getTime()) ? asOf : format(date, 'd MMM yyyy, HH:mm');
}

/** Chip text for the two independent axes; an unknown axis says so instead of guessing. */
export function typeChipTexts(scope: TranscriptScope | null, authenticity: TranscriptAuthenticity | null) {
  return {
    scope: scope ? SCOPE_TEXT[scope] : 'Scope not labelled',
    authenticity: authenticity ? AUTHENTICITY_TEXT[authenticity] : 'Authenticity not selected',
  };
}

/** A seal is shown only for an official view that the server actually issued. */
export function showsSeal(view: Pick<TranscriptLabelView, 'authenticity' | 'issuance'>): boolean {
  return view.authenticity === 'official' && view.issuance !== null;
}

function plural(count: number, word: string): string {
  return `${count} result${count === 1 ? '' : 's'} ${word}`;
}

/** Document banner text, e.g. "Unofficial - interim as of 30 Jun 2026, 00:00. 2 results pending." */
export function bannerText(view: TranscriptLabelView): string {
  const auth = view.authenticity ? AUTHENTICITY_TEXT[view.authenticity] : 'Authenticity not selected';
  const parts: string[] = [];
  if (view.scope === 'interim') {
    parts.push(view.as_of ? `interim as of ${formatAsOf(view.as_of)}` : 'interim, as-of boundary not stated');
  } else if (view.scope === 'final') {
    parts.push('final');
  } else {
    parts.push('scope not labelled');
  }
  let text = `${auth} - ${parts.join(' ')}.`;
  if (showsSeal(view) && view.issuance) {
    text += ` Issued ${formatAsOf(view.issuance.issued_at)} by ${view.issuance.issuer_id}, key v${view.issuance.key_version}.`;
  }
  if (!view.markers_reported) {
    text += ' Pending, appealed and omitted results are not reported by this source.';
    return text;
  }
  const counts = [
    view.pending_results.length ? plural(view.pending_results.length, 'pending') : null,
    view.appealed_results.length ? plural(view.appealed_results.length, 'under appeal') : null,
    view.omitted_results.length ? plural(view.omitted_results.length, 'deliberately omitted') : null,
  ].filter(Boolean);
  return counts.length ? `${text} ${counts.join(', ')}.` : text;
}

/** Exact money text: the decimal string and currency exactly as recorded, no float maths. */
export function feeObligationText(fee: TranscriptFeeObligation | null | undefined): string {
  if (!fee) return 'No fee obligation recorded';
  return `${fee.currency} ${fee.amount} (schedule v${fee.schedule_version})`;
}

export const FEE_PROTECTED_RIGHT_NOTE =
  'A fee never blocks access the learner is otherwise entitled to.';

export const PURPOSE_NOTE =
  'Choosing a purpose does not by itself allow sharing with another institution.';

export const RECIPIENT_CHANGE_NOTE =
  'The recipient changed. Disclosure must be authorized again for the new recipient before anything is shared.';

/** FR-016: a recipient substitution always needs a fresh authorization. */
export function recipientChanged(previous: string | null | undefined, next: string): boolean {
  return Boolean(previous) && previous!.trim() !== next.trim();
}

/** FR-017: never "received", "accepted" or "relied on" without authentic outcome evidence. */
export function deliveryClaimText(delivery: TranscriptDeliveryRecord): string {
  const base = `Delivered to ${delivery.recipient_id} on ${formatAsOf(delivery.delivered_at)}. This records delivery only.`;
  return delivery.outcome_status === 'evidenced'
    ? `${base} A separate authentic outcome record exists.`
    : `${base} No acceptance or reliance by the recipient is claimed.`;
}

export type VerificationTone = 'success' | 'warning' | 'error';

/** Verification status text from the server's record; the client never verifies bytes. */
export function verificationSummary(record: TranscriptIssuanceRecord): { tone: VerificationTone; text: string } {
  const v = record.verification;
  if (!v.key_found) return { tone: 'error', text: `Issuer key v${v.key_version} not found. Not verifiable.` };
  if (!v.signature_valid || !v.digest_matches) {
    return { tone: 'error', text: 'Signature does not verify against the exact bytes.' };
  }
  const keyText = `Signed with key v${v.key_version} (${v.key_state ?? 'state unknown'}).`;
  if (record.superseded_by) {
    return { tone: 'warning', text: `Verifies. ${keyText} Superseded by issuance ${record.superseded_by}.` };
  }
  if (v.key_state === 'revoked') return { tone: 'warning', text: `Verifies. ${keyText} The key has been revoked since.` };
  return { tone: 'success', text: `Verifies. ${keyText}` };
}

export const ISSUANCE_STATES = ['requested', 'source_frozen', 'generating', 'verified', 'issued'] as const;

export const ISSUANCE_STATE_TEXT: Record<(typeof ISSUANCE_STATES)[number], string> = {
  requested: 'Requested',
  source_frozen: 'Source frozen',
  generating: 'Generating',
  verified: 'Verified',
  issued: 'Issued',
};

/** The labels a client-generated report card carries: unofficial, interim, no seal. */
export function unofficialProjectionView(asOf: string | null): TranscriptLabelView {
  return {
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: asOf,
    pending_results: [],
    appealed_results: [],
    omitted_results: [],
    issuance: null,
    markers_reported: false,
  };
}
