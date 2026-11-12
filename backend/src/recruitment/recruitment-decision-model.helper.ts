import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RECRUITMENT_REFUSAL, type Verdict } from './recruitment-policy.helper';
import { permittedPacketFields } from './recruitment-application-model.helper';
import { intentDigest } from './recruitment-requisition-model.helper';

export const DECISION_OPERATION = 'decision.record';

/** Stored decision: immutable once written (no update path exists). */
export interface DecisionRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  application_id: string;
  application_version: number;
  requisition_id: string;
  criteria_revision: number;
  evidence_digest: string;
  reviewer_user_id: string;
  outcome: string;
  reasons: Prisma.JsonValue;
  intent_id: string;
  digest: string;
  recorded_at: Date;
}

/** Stable JSON (sorted keys at every depth) so the same evidence always digests the same. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0),
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** SHA-256 over the application version, its permitted fields and the usable check ids: the evidence a reviewer saw. */
export function applicationEvidenceDigest(
  app: {
    version: number;
    fields: Prisma.JsonValue;
  },
  usableCheckIds: readonly string[] = [],
): string {
  return createHash('sha256')
    .update(
      canonical({
        version: app.version,
        fields: permittedPacketFields(app.fields),
        // A dispute removes a check from this list, so the digest changes and a
        // decision reviewed before the dispute is refused as stale (FR-006, FR-017).
        ...(usableCheckIds.length > 0
          ? { checks: [...usableCheckIds].sort() }
          : {}),
      }),
    )
    .digest('hex');
}

export function decisionIntentDigest(
  applicationId: string,
  payload: unknown,
): string {
  return intentDigest(DECISION_OPERATION, applicationId, payload);
}

const DECISION_REFUSAL_CODES: Partial<Record<string, ErrorCode>> = {
  [RECRUITMENT_REFUSAL.DECISION_NOT_HUMAN]:
    ErrorCode.RECRUITMENT_DECISION_NOT_AUTHORIZED,
  [RECRUITMENT_REFUSAL.DECISION_NOT_AUTHORIZED]:
    ErrorCode.RECRUITMENT_DECISION_NOT_AUTHORIZED,
  [RECRUITMENT_REFUSAL.DECISION_REVIEWER_CONFLICTED]:
    ErrorCode.RECRUITMENT_DECISION_REVIEWER_CONFLICTED,
  [RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE]:
    ErrorCode.RECRUITMENT_DECISION_STALE_EVIDENCE,
  [RECRUITMENT_REFUSAL.DECISION_REASONS_REQUIRED]:
    ErrorCode.RECRUITMENT_DECISION_REASONS_REQUIRED,
  [RECRUITMENT_REFUSAL.DECISION_CONCURRENT]:
    ErrorCode.RECRUITMENT_DECISION_CONCURRENT,
};

/** Converts a refused decision verdict into the registered domain error. */
export function decisionRefusal(verdict: Extract<Verdict, { ok: false }>) {
  return new DomainException(
    DECISION_REFUSAL_CODES[verdict.reason] ??
      ErrorCode.RECRUITMENT_DECISION_NOT_AUTHORIZED,
    'The decision was refused; the prior record is unchanged',
  );
}

export function projectDecision(row: DecisionRow) {
  return {
    id: row.id,
    application_id: row.application_id,
    application_version: row.application_version,
    criteria_revision: row.criteria_revision,
    evidence_digest: row.evidence_digest,
    outcome: row.outcome,
    reasons: row.reasons,
    recorded_at: row.recorded_at.toISOString(),
  };
}
