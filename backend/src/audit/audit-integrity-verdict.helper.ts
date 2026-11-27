import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 37 FR-003 / BP-BLUEPRINT-0432-R01-AC-001: audit search, view and
 * export CONSUME an integrity verdict and deny without payload when a retained
 * event in the requested range is reported mutated. Producing the verdict
 * (hash chain or equivalent) is Feature 78 / BP-AUDIT-INTEGRITY-001 and is out
 * of scope here; until a producer is wired, every page reports
 * `integrity: 'UNVERIFIED'` so no response claims verified integrity.
 */
export type AuditIntegrityStatus = 'VERIFIED' | 'UNVERIFIED';

export interface AuditIntegrityVerdict {
  status: AuditIntegrityStatus;
  /** Ids in the checked set the producer reports as mutated. */
  mutatedIds: string[];
}

export interface AuditIntegrityVerdictSource {
  verify(eventIds: string[]): Promise<AuditIntegrityVerdict>;
}

export const AUDIT_INTEGRITY_VERDICT_SOURCE = Symbol(
  'AUDIT_INTEGRITY_VERDICT_SOURCE',
);

/** No producer exists yet: nothing is reported mutated, nothing is verified. */
export class UnverifiedAuditIntegritySource implements AuditIntegrityVerdictSource {
  verify(): Promise<AuditIntegrityVerdict> {
    return Promise.resolve({ status: 'UNVERIFIED', mutatedIds: [] });
  }
}

const logger = new Logger('AuditIntegrity');

export type AuditPageIntegrityDecision =
  | { allowed: true; status: AuditIntegrityStatus }
  | { allowed: false; reason: 'TAMPERED' };

/**
 * Pure verdict for one page: denied when any requested event is reported
 * mutated; otherwise the producer's status (an empty page is VERIFIED, since
 * it discloses nothing). Carries no event id.
 */
export function evaluatePageIntegrity(
  verdict: AuditIntegrityVerdict,
  eventIds: string[],
): AuditPageIntegrityDecision {
  if (eventIds.length === 0) return { allowed: true, status: 'VERIFIED' };
  const requested = new Set(eventIds);
  if (verdict.mutatedIds.some((id) => requested.has(id))) {
    return { allowed: false, reason: 'TAMPERED' };
  }
  return { allowed: true, status: verdict.status };
}

/**
 * Deny the whole page when any of its events is reported mutated. The error
 * names no event id and the page's rows are never returned, so the read and
 * the export path disclose nothing from the tampered range.
 */
export async function assertPageIntegrity(
  source: AuditIntegrityVerdictSource,
  eventIds: string[],
): Promise<AuditIntegrityStatus> {
  if (eventIds.length === 0) return 'VERIFIED';
  const decision = evaluatePageIntegrity(
    await source.verify(eventIds),
    eventIds,
  );
  if (!decision.allowed) {
    logger.error('Audit integrity: mutated retained event in requested range');
    throw new DomainException(
      ErrorCode.AUDIT_INTEGRITY_TAMPERED,
      'This range of audit facts failed its integrity check and cannot be shown or exported.',
    );
  }
  return decision.status;
}
