import {
  GlobalAc,
  RehearsalRecord,
  ReleaseSignal,
  TYPED_OFFLINE_REGISTER,
  TYPED_OFFLINE_SIGNALS,
  missingRehearsals,
  rowActivationBlockers,
  signalDefects,
} from '../common/release-global-ac.helper';
import {
  TcbState,
  availableControlActions,
} from '../common/release-tcb.helper';
import { PRODUCTION_ADMISSION_ACCEPTED } from './release-control-runtime.helper';

/**
 * Feature 39 FR-014 / FR-013 activation preconditions, evaluated by
 * ReleaseControlService BEFORE the key/quorum/generation decision:
 *
 * 1. FR-014: a bound row with any PENDING global-AC cell (or a row unknown to
 *    the register) blocks activation until the LB-06 review records APPLIES or
 *    N/A:<decision-receipt-ref>. PENDING is never read as satisfied.
 * 2. AC-010 (APPLIES): mixed-version coexistence, rollback and feature-disable
 *    must each be rehearsed and passed against a named topology.
 * 3. AC-011 (APPLIES): every signal names owner, threshold and runbook.
 * 0. INV-AUTHZ-028: feature 39 is subordinate to ADR-007. Without the accepted
 *    ADR-007 production admission (owner receipts, signed boot policy) no
 *    activation commits, whatever the local key/quorum/precondition checks say.
 * 4. FR-013: under any TCB fault new activation fails closed, while the
 *    emergency disable (pre-admitted local policy) and reconciliation of
 *    already-initiated effects stay available.
 *
 * Deny by default: no rehearsal evidence is admitted today and every bound row
 * still has PENDING cells, so activation is always refused in this build.
 */

/** The four register rows bound to feature 39; every activation carries them. */
export const TYPED_OFFLINE_BOUND_ROWS: readonly string[] = Object.keys(
  TYPED_OFFLINE_REGISTER,
);

/** Admitted rehearsal evidence (AC-010). Empty: nothing rehearsed yet. */
export const ADMITTED_REHEARSAL_RECORDS: readonly RehearsalRecord[] = [];

export type ActivationPreconditionReason =
  | 'ADR007_ADMISSION_NOT_ACCEPTED'
  | 'GLOBAL_AC_PENDING'
  | 'COMMUNICATION_GLOBAL_AC_PENDING'
  | 'UNKNOWN_ROW'
  | 'REHEARSAL_MISSING'
  | 'SIGNAL_DEFECT'
  | 'TCB_FAULT';

export interface ActivationPreconditionRefusal {
  reason: ActivationPreconditionReason;
  row_id?: string;
  cells?: GlobalAc[];
  paths?: string[];
  signals?: string[];
  faults?: string[];
}

export interface ActivationPreconditionVerdict {
  allow: boolean;
  refusals: ActivationPreconditionRefusal[];
  /** Typed, deduplicated reason codes for the minimised receipt (AC-007). */
  reasons: ActivationPreconditionReason[];
  controls: ReturnType<typeof availableControlActions>;
}

export function evaluateActivationPreconditions(input: {
  tcb: TcbState;
  rows?: readonly string[];
  rehearsals?: readonly RehearsalRecord[];
  signals?: readonly ReleaseSignal[];
}): ActivationPreconditionVerdict {
  const refusals: ActivationPreconditionRefusal[] = [];
  // Read at call time (never cached): the single ADR-007 acceptance seam.
  if (!(PRODUCTION_ADMISSION_ACCEPTED as boolean))
    refusals.push({ reason: 'ADR007_ADMISSION_NOT_ACCEPTED' });
  for (const rowId of input.rows ?? TYPED_OFFLINE_BOUND_ROWS) {
    const blockers = rowActivationBlockers(rowId);
    if (blockers === 'UNKNOWN_ROW')
      refusals.push({ reason: 'UNKNOWN_ROW', row_id: rowId });
    else if (blockers.length > 0)
      refusals.push({
        reason: rowId.startsWith('BP-COMMS-')
          ? 'COMMUNICATION_GLOBAL_AC_PENDING'
          : 'GLOBAL_AC_PENDING',
        row_id: rowId,
        cells: blockers,
      });
  }
  const missing = missingRehearsals(
    input.rehearsals ?? ADMITTED_REHEARSAL_RECORDS,
  );
  if (missing.length > 0)
    refusals.push({ reason: 'REHEARSAL_MISSING', paths: missing });
  const defects = signalDefects(input.signals ?? TYPED_OFFLINE_SIGNALS);
  if (defects.length > 0)
    refusals.push({ reason: 'SIGNAL_DEFECT', signals: defects });

  const actions = availableControlActions(input.tcb);
  if (!actions.activate || input.tcb.faults.length > 0) {
    refusals.push({
      reason: 'TCB_FAULT',
      faults: input.tcb.faults.map((f) => `${f.component}:${f.fault}`),
    });
  }
  // The containment path never depends on the TCB it is containing (spec
  // edge case: the disable uses the pre-admitted local policy), and
  // already-initiated effects stay reconcilable (FR-013).
  const controls = {
    ...actions,
    activate: actions.activate && refusals.length === 0,
    admit: actions.admit && input.tcb.faults.length === 0,
    rollback: actions.rollback && input.tcb.faults.length === 0,
    emergency_disable: true,
    reconcile_initiated: true,
  };
  const reasons = [...new Set(refusals.map((r) => r.reason))];
  return { allow: refusals.length === 0, refusals, reasons, controls };
}
