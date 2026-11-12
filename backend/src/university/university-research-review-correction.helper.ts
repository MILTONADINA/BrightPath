import { createHash } from 'node:crypto';
import { recordCorrection } from './research-review.helper';
import type { CreateReviewCorrectionDto } from './dto/university-research-review-correction.dto';

/** The review as a correction reader may see it: the original decision is kept. */
export interface ReviewCorrectionView {
  id: string;
  review_id: string;
  kind: string;
  reasons: string[];
  created_at: Date;
  /** Always false: a correction or appeal never grants data-collection permission. */
  implies_collection: false;
}

export function correctionView(row: {
  id: string;
  review_id: string;
  kind: string;
  reasons: string[];
  created_at: Date;
}): ReviewCorrectionView {
  return {
    id: row.id,
    review_id: row.review_id,
    kind: row.kind,
    reasons: [...row.reasons],
    created_at: row.created_at,
    implies_collection: false,
  };
}

/** Digest of the correction request as the intent first carried it. */
export function correctionDigest(
  reviewId: string,
  dto: CreateReviewCorrectionDto,
): string {
  return createHash('sha256')
    .update(JSON.stringify([reviewId, dto.kind, dto.reasons]))
    .digest('hex');
}

export type CorrectionVerdict =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: 'AUTHORITY_MISSING' | 'REASON_REQUIRED';
    };

/**
 * A correction or appeal needs a live panel authority for the project and at
 * least one non-blank reason. The original decision is never replaced: the
 * result carries the original outcome beside the new record.
 */
export function evaluateCorrection(input: {
  readonly authorityActive: boolean;
  readonly reasons: readonly string[];
}): CorrectionVerdict {
  if (!input.authorityActive) return { ok: false, code: 'AUTHORITY_MISSING' };
  if (!input.reasons.some((reason) => reason.trim() !== '')) {
    return { ok: false, code: 'REASON_REQUIRED' };
  }
  return { ok: true };
}

/** Pairs a new correction with the decision it answers; the decision is untouched. */
export function pairWithOriginal(
  originalDecision: string,
  kind: string,
): {
  readonly originalDecision: string;
  readonly kind: string;
  readonly impliesCollection: false;
} {
  const recorded = recordCorrection(
    { outcome: originalDecision },
    { outcome: kind },
  );
  return {
    originalDecision: recorded.original.outcome,
    kind: recorded.correction.outcome,
    impliesCollection: recorded.impliesCollection,
  };
}
