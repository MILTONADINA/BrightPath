/**
 * FR-002 / US-60.2: independent review of a protective measure through the
 * NestJS backend (`backendApi`, same-origin BFF). Split from conduct.ts to keep
 * that file under the portal line cap.
 */
import { backendApi } from '../backendApi';

export type MeasureReviewDecision = 'continue' | 'extend' | 'end';

export interface MeasureReviewInput {
  /** Minted once per dialog opening and reused on retry; sent as Idempotency-Key. */
  intent_id: string;
  decision: MeasureReviewDecision;
  reason_code: string;
  /** Extend only. */
  new_review_by?: string;
  /** Extend only. */
  new_expires_at?: string;
}

export interface MeasureReviewResult {
  id: string;
  measure_id: string;
  decision: MeasureReviewDecision;
  reason_code: string;
  new_review_by: string | null;
  new_expires_at: string | null;
  reviewer_id: string;
  reviewed_at: string;
  replayed: boolean;
}

export async function recordProtectiveMeasureReview(
  measureId: string,
  input: MeasureReviewInput,
): Promise<MeasureReviewResult> {
  const { data } = await backendApi.post<MeasureReviewResult>(
    `/disciplinary/protective-measures/${encodeURIComponent(measureId)}/review`,
    input,
    { headers: { 'Idempotency-Key': input.intent_id } },
  );
  return data;
}
