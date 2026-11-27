import type { TranscriptIssuance, TranscriptLabelRecord } from '@/lib/api/transcript-issuance';
import { type TranscriptLabelView } from './transcript-labels';

/** The document view: authenticity is official only when the server issued it. */
export function documentView(
  labels: TranscriptLabelRecord | null,
  issuance: TranscriptIssuance | null,
): TranscriptLabelView | null {
  if (!labels && !issuance) return null;
  return {
    scope: labels?.scope ?? null,
    authenticity: issuance ? 'official' : (labels?.authenticity ?? null),
    as_of: labels?.as_of ?? null,
    pending_results: labels?.pending_results ?? [],
    appealed_results: labels?.appealed_results ?? [],
    omitted_results: labels?.omitted_results ?? [],
    issuance: issuance
      ? { issuer_id: issuance.issuer_id, key_version: issuance.key_version, issued_at: issuance.issued_at }
      : null,
    markers_reported: labels !== null,
  };
}
