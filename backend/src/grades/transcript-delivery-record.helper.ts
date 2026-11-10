/**
 * FR-017 / US-90.9 (BP-BLUEPRINT-0587-001): a transcript disclosure may record
 * DELIVERY to a recipient, and nothing more. Acceptance, recognition or reliance
 * by the recipient is a separate claim that only an authentic outcome record
 * can support. Choosing a purpose (transfer, scholarship) grants delivery only.
 *
 * The outcome input type deliberately has no client-asserted variant: a claim
 * that the recipient accepted the transcript can only be built from evidence
 * an authenticated source produced, so the caller cannot upgrade a delivery
 * into an acceptance by passing a flag.
 */

/** Outcome evidence produced by an authenticated source (never by the client). */
export interface AuthenticOutcomeEvidence {
  evidence_id: string;
  source: 'verified_callback' | 'recipient_attestation_verified';
  observed_at: string;
}

export interface TranscriptDeliveryInput {
  request_id: string;
  purpose_code: string;
  recipient_id: string;
  delivered_at: string;
  outcome?: AuthenticOutcomeEvidence | null;
}

export type TranscriptDeliveryRecord = {
  request_id: string;
  purpose_code: string;
  recipient_id: string;
  delivery: { status: 'delivered'; delivered_at: string };
  claim: 'delivery_only';
  outcome:
    | { status: 'not_evidenced' }
    | { status: 'evidenced'; evidence_id: string; observed_at: string };
};

const requireText = (value: string, field: string): string => {
  const trimmed = value.trim();
  if (!trimmed)
    throw new Error(`TRANSCRIPT.DELIVERY.INVALID: ${field} is required`);
  return trimmed;
};

/**
 * Build the delivery record. Without authentic outcome evidence the outcome is
 * `not_evidenced`; the record never states that the recipient accepted,
 * recognised or relied on the transcript.
 */
export function buildTranscriptDeliveryRecord(
  input: TranscriptDeliveryInput,
): TranscriptDeliveryRecord {
  const outcome = input.outcome
    ? {
        status: 'evidenced' as const,
        evidence_id: requireText(input.outcome.evidence_id, 'evidence_id'),
        observed_at: input.outcome.observed_at,
      }
    : { status: 'not_evidenced' as const };
  return {
    request_id: requireText(input.request_id, 'request_id'),
    purpose_code: requireText(input.purpose_code, 'purpose_code'),
    recipient_id: requireText(input.recipient_id, 'recipient_id'),
    delivery: { status: 'delivered', delivered_at: input.delivered_at },
    claim: 'delivery_only',
    outcome,
  };
}
