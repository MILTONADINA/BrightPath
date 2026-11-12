/**
 * Feature 41 FR-008 / US-41.4: shared "Correct with reason" pattern types.
 *
 * A committed high-integrity record (attendance, grade, payment, correction)
 * is never undone or rewritten: it is corrected by appending a new version
 * with a reason, under the caller's admitted correction operation. Each
 * owning domain feature supplies its aggregate path, its correction
 * operation id and its domain payload; this pattern supplies the reason,
 * intent and idempotency envelope, the prior-version display and the
 * outcome mapping.
 */
import type { ReactNode } from 'react';
import type { UxOutcome } from '@/components/states/view-state';

/** One labelled value of the version the actor is correcting. */
export interface CorrectionVersionField {
  label: string;
  value: ReactNode;
}

/** The committed version being corrected; it stays visible and is retained. */
export interface CorrectionPriorVersion {
  /** Opaque version id (the domain's `<aggregate>_versions` row). */
  versionId: string;
  /** Version number, shown as text. */
  version: number;
  /** Human time it was committed, already formatted for the reader's locale. */
  committedAt?: string;
  fields: CorrectionVersionField[];
}

/** The domain-owned part of the request body (never intent_id or reason). */
export type CorrectionPayload = Readonly<Record<string, unknown>>;

export interface CorrectionRequest {
  /**
   * Aggregate path supplied by the owning domain feature, relative to
   * /api/v1, e.g. "attendance/sessions". Lowercase segments only.
   */
  aggregatePath: string;
  recordId: string;
  intentId: string;
  idempotencyKey: string;
  reason: string;
  payload: CorrectionPayload;
}

export interface CorrectionSubmitResult {
  outcome: UxOutcome;
  /** Response body (success data or the error envelope), for the domain resolver. */
  body: unknown;
}

/** One correction attempt: one intent and one idempotency key, reused on any repeat. */
export interface CorrectionIntent {
  intentId: string;
  idempotencyKey: string;
  /** The prior version the intent was created against. */
  forVersionId: string;
}

export type CorrectionPhase = 'editing' | 'submitting' | 'committed' | 'outcome';
