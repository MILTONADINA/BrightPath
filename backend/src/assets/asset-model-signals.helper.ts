import { createHash } from 'crypto';
import { Logger } from '@nestjs/common';

/**
 * FR-016 AC-011 (BP-GLOBAL-AC-011): structured, redacted operational signals
 * for the non-stock rows of Feature 59 (BPB-ASSET-STOCK-MODEL).
 *
 * Spec "Observability & Operations": logs are structured and redacted
 * (operation id, asset/item id hashes, versions, outcomes; never supplier
 * contact details or free text). Each signal therefore carries only:
 *   - `signal`     the metric name the spec declares;
 *   - `operation`  a fixed operation id from this module (no caller text);
 *   - `asset_hash` a SHA-256 prefix of the asset/work-order id, never the id;
 *   - `outcome`    the typed refusal code;
 *   - `owner`, `threshold`, `runbook_ref` from the static catalogue below.
 *
 * OPEN (recorded for the LB-06 review, not guessed): the spec names neither an
 * on-call owner nor an alert threshold for these three counters, so `owner`
 * and `threshold` are the explicit `PENDING` markers below. The runbook refs
 * point at the spec's Failure Modes & Recovery rows, which are the only
 * recovery text the spec gives for these outcomes. These are log lines, not
 * exported metrics; no alerting stack consumes them yet (same gap as
 * OPS-ALERTING-001 in transport).
 */
export type AssetModelSignalName =
  | 'asset_custody_conflict_total'
  | 'maintenance_acceptance_missing_total'
  | 'asset_policy_missing_total';

export interface AssetModelSignalDefinition {
  outcome: string;
  owner: string;
  threshold: string;
  runbook_ref: string;
}

const SPEC_REF =
  'features/feature-59-asset-stock-model.md#failure-modes--recovery';
const OWNER_PENDING = 'PENDING:OWNER-DECISION (spec names no on-call owner)';
const THRESHOLD_PENDING =
  'PENDING:OWNER-DECISION (spec names no alert threshold for this counter)';

export const ASSET_MODEL_SIGNALS: Readonly<
  Record<AssetModelSignalName, AssetModelSignalDefinition>
> = Object.freeze({
  asset_custody_conflict_total: {
    outcome: 'ASSET.CUSTODY.STALE',
    owner: OWNER_PENDING,
    threshold: THRESHOLD_PENDING,
    runbook_ref: `${SPEC_REF} (Concurrent assign/transfer of one asset: reload and retry)`,
  },
  maintenance_acceptance_missing_total: {
    outcome: 'MAINTENANCE.ACCEPTANCE.MISSING',
    owner: OWNER_PENDING,
    threshold: THRESHOLD_PENDING,
    runbook_ref: `${SPEC_REF} (Vendor timeout in maintenance: inspector accepts or rejects later)`,
  },
  asset_policy_missing_total: {
    outcome: 'POLICY_MISSING',
    owner: OWNER_PENDING,
    threshold: THRESHOLD_PENDING,
    runbook_ref: `${SPEC_REF} (Policy missing at valuation: publish the policy version)`,
  },
});

/** Fixed operation ids; a signal never carries caller-supplied text. */
export type AssetModelOperation =
  | 'asset.custody.handover'
  | 'maintenance.request.update'
  | 'maintenance.work_order.complete'
  | 'asset.return_to_service'
  | 'asset.valuation.read';

const logger = new Logger('AssetModelSignals');

/**
 * One-way, non-reversible reference to an id: 16 hex chars of a domain-tagged
 * SHA-256, so a line can be grouped by subject without carrying the protected
 * identifier (CLAUDE.md rule 8).
 */
export function hashAssetRef(id: string | null | undefined): string | null {
  if (!id) return null;
  return createHash('sha256')
    .update(`asset-model:${id}`)
    .digest('hex')
    .slice(0, 16);
}

export interface AssetModelSignalLine {
  message: 'ASSET_MODEL_SIGNAL';
  signal: AssetModelSignalName;
  operation: AssetModelOperation;
  asset_hash: string | null;
  outcome: string;
  reason?: string;
  owner: string;
  threshold: string;
  runbook_ref: string;
}

/**
 * Emit one redacted signal. `reason` must be a typed enum value (for example a
 * ValuationMissingReason), never free text. Emitting must never change the
 * answer the caller receives, so any logger failure is swallowed.
 */
export function recordAssetModelSignal(
  signal: AssetModelSignalName,
  operation: AssetModelOperation,
  subjectId: string | null | undefined,
  reason?: string,
): AssetModelSignalLine {
  const def = ASSET_MODEL_SIGNALS[signal];
  const line: AssetModelSignalLine = {
    message: 'ASSET_MODEL_SIGNAL',
    signal,
    operation,
    asset_hash: hashAssetRef(subjectId),
    outcome: def.outcome,
    ...(reason ? { reason } : {}),
    owner: def.owner,
    threshold: def.threshold,
    runbook_ref: def.runbook_ref,
  };
  try {
    logger.warn(JSON.stringify(line));
  } catch {
    // A signal is observability only; it never alters the refusal.
  }
  return line;
}
