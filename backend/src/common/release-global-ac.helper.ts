/**
 * BPA-TYPED-OFFLINE - register applicability for the four bound rows
 * (FR-014, BP-GLOBAL-AC-013).
 *
 * The cells are copied from the spec's generated table; PENDING is an open
 * owner/reviewer disposition (LB-06) that BLOCKS activation of its row and is
 * never read as satisfied, and N/A is never inferred. The APPLIES cells bind
 * now: AC-007 redacted manifest/receipt data, AC-010 rehearsal paths, AC-011
 * signals with owner/threshold/runbook, AC-012 mutation-proof targets.
 */

import { communicationRowCells } from '../communication/communication-activation.register';

export type AcCell = 'APPLIES' | 'PENDING' | `N/A:${string}`;
export type GlobalAc = `AC-${string}`;

const ac = (n: number): GlobalAc =>
  `AC-${String(n).padStart(3, '0')}` as GlobalAc;
const range = (a: number, b: number): GlobalAc[] =>
  Array.from({ length: b - a + 1 }, (_, i) => ac(a + i));

function cells(
  applies: GlobalAc[],
  pending: GlobalAc[],
): Readonly<Record<GlobalAc, AcCell>> {
  const out: Record<string, AcCell> = {};
  for (const a of applies) out[a] = 'APPLIES';
  for (const p of pending) out[p] = 'PENDING';
  return out;
}

const RELEASE_ROW_CELLS = cells(
  [ac(7), ac(10), ac(11), ac(12), ac(13)],
  [...range(1, 6), ac(8), ac(9)],
);

export const TYPED_OFFLINE_REGISTER: Readonly<
  Record<string, Readonly<Record<GlobalAc, AcCell>>>
> = {
  'BP-BLUEPRINT-0017-001': cells([ac(13)], range(1, 12)),
  'BP-RELEASE-MANIFEST-001': RELEASE_ROW_CELLS,
  'BP-RELEASE-OPERATIONS-001': RELEASE_ROW_CELLS,
  'BP-RELEASE-TCB-001': RELEASE_ROW_CELLS,
};

/** FR-014: a row may activate only when no cell is PENDING (or unknown). */
export function rowActivationBlockers(
  rowId: string,
): GlobalAc[] | 'UNKNOWN_ROW' {
  const communication = communicationRowCells(rowId);
  if (communication) {
    return range(1, 13).filter(
      (a) => communication[`BP_GLOBAL_${a.replace('-', '_')}`] === 'PENDING',
    );
  }
  const row = TYPED_OFFLINE_REGISTER[rowId];
  if (!row) return 'UNKNOWN_ROW';
  return range(1, 13).filter((a) => {
    const cell = row[a];
    return cell === undefined || cell === 'PENDING';
  });
}

// ---------------------------------------------------- AC-007 minimisation

const RECEIPT_ALLOWED_FIELDS = [
  'receipt_id',
  'intent_id',
  'action',
  'result',
  'reasons',
  'manifest_id',
  'generation',
  'created_at',
] as const;

/**
 * AC-007: a receipt/manifest projection keeps only identifiers, outcome and
 * typed reasons; bodies, signatures, payloads and actor identities are dropped.
 */
export function redactReceipt(
  raw: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of RECEIPT_ALLOWED_FIELDS)
    if (raw[k] !== undefined) out[k] = raw[k];
  return out;
}

// --------------------------------------------------------- AC-011 signals

export interface ReleaseSignal {
  metric: string;
  owner: string;
  threshold: string;
  runbook: string;
}

/** Spec Observability & Operations: no tenant labels; owner per OWNER-OPS-001. */
export const TYPED_OFFLINE_SIGNALS: readonly ReleaseSignal[] = [
  {
    metric: 'operation_gate_denied_total',
    owner: 'OWNER-OPS-001',
    threshold: 'review weekly; page on generic-sync write > 0',
    runbook: 'emergency disable',
  },
  {
    metric: 'catalogue_unmapped_binding_total',
    owner: 'OWNER-OPS-001',
    threshold: '> 0 in a production-candidate build blocks and pages',
    runbook: 'manifest rollback',
  },
  {
    metric: 'manifest_admission_total',
    owner: 'OWNER-OPS-001',
    threshold: 'any refused production admission reviewed',
    runbook: 'manifest rollback',
  },
  {
    metric: 'tcb_fault_total',
    owner: 'OWNER-OPS-001',
    threshold: 'any increment pages',
    runbook: 'key registry unreachable',
  },
  {
    metric: 'outbox_pending_age_seconds',
    owner: 'OWNER-OPS-001',
    threshold: 'p95 above envelope freshness warns',
    runbook: 'indeterminate outbox',
  },
  {
    metric: 'outbox_conflict_total',
    owner: 'OWNER-OPS-001',
    threshold: 'indeterminate older than 24 h warns; growth 3 h pages',
    runbook: 'indeterminate outbox',
  },
  {
    metric: 'revocation_denied_before_effect_total',
    owner: 'OWNER-OPS-001',
    threshold: 'weekly review; any effect after revocation is an incident',
    runbook: 'queued intent after revocation',
  },
];

export function signalDefects(signals: readonly ReleaseSignal[]): string[] {
  return signals
    .filter((s) =>
      [s.metric, s.owner, s.threshold, s.runbook].some(
        (v) => !v || v.trim() === '',
      ),
    )
    .map((s) => s.metric || '<unnamed>');
}

// --------------------------------------------- AC-010 / AC-012 rehearsals

/** AC-010: paths that must be rehearsed against the real topology. */
export const REHEARSAL_PATHS = [
  'MIXED_VERSION_COEXISTENCE',
  'ROLLBACK',
  'FEATURE_DISABLE',
] as const;

/** AC-012: enforcement boundaries that need a revert/fail/restore/pass proof. */
export const MUTATION_PROOF_TARGETS = [
  'catalogue-totality',
  'signature-check',
  'monotonic-compare',
  'effect-time-recheck',
  'tcb-self-authorization',
] as const;

export interface RehearsalRecord {
  path: (typeof REHEARSAL_PATHS)[number];
  topology_ref: string;
  passed: boolean;
}

/** AC-010: every path rehearsed and passed against a named topology. */
export function missingRehearsals(
  records: readonly RehearsalRecord[],
): string[] {
  return REHEARSAL_PATHS.filter(
    (p) =>
      !records.some(
        (r) => r.path === p && r.passed && r.topology_ref.trim() !== '',
      ),
  );
}
