// These rows isolate the FR-014 / AC-010 / AC-011 / FR-013 preconditions, so the
// ADR-007 subordination term (INV-AUTHZ-028) is held accepted here; it is proved
// on its own in release-control-adr007-subordination.spec.ts.
jest.mock('./release-control-runtime.helper', () => ({
  ...jest.requireActual('./release-control-runtime.helper'),
  PRODUCTION_ADMISSION_ACCEPTED: true,
}));

import { TcbState } from '../common/release-tcb.helper';
import {
  RehearsalRecord,
  TYPED_OFFLINE_SIGNALS,
} from '../common/release-global-ac.helper';
import {
  TYPED_OFFLINE_BOUND_ROWS,
  evaluateActivationPreconditions,
} from './release-activation-preconditions.helper';

/**
 * Feature 39 FR-014 (BP-GLOBAL-AC-013) and FR-013: PENDING register cells,
 * unknown rows, missing rehearsals, defective signals and any TCB fault deny
 * activation with typed reasons, while disable and reconciliation stay
 * available.
 */
const HEALTHY: TcbState = {
  established: true,
  faults: [],
  product_operations_available: true,
  disable_path_available: true,
  reconciliation_available: true,
} as TcbState;

const FAULTED: TcbState = {
  established: false,
  faults: [{ component: 'CLOCK_SOURCE', fault: 'CLOCK_SKEWED' }],
  product_operations_available: false,
  disable_path_available: false,
  reconciliation_available: true,
} as TcbState;

const ALL_REHEARSED: RehearsalRecord[] = [
  { path: 'MIXED_VERSION_COEXISTENCE', topology_ref: 'topo-1', passed: true },
  { path: 'ROLLBACK', topology_ref: 'topo-1', passed: true },
  { path: 'FEATURE_DISABLE', topology_ref: 'topo-1', passed: true },
];

describe('feature 39 activation applicability and release-control operations', () => {
  it('BP-GLOBAL-AC-013 FR-014: PENDING cells block each row, APPLIES cells are enforced as rehearsals and signals, a TCB fault keeps disable available', () => {
    expect(TYPED_OFFLINE_BOUND_ROWS).toHaveLength(4);
    const pending = evaluateActivationPreconditions({
      tcb: HEALTHY,
      rehearsals: ALL_REHEARSED,
    });
    expect(pending.allow).toBe(false);
    expect(pending.reasons).toContain('GLOBAL_AC_PENDING');
    expect(
      pending.refusals.find((r) => r.row_id === 'BP-BLUEPRINT-0017-001')?.cells,
    ).toHaveLength(12);
    const manifestRow = pending.refusals.find(
      (r) => r.row_id === 'BP-RELEASE-MANIFEST-001',
    );
    expect(manifestRow?.cells).toEqual(
      expect.arrayContaining(['AC-001', 'AC-006', 'AC-008', 'AC-009']),
    );
    expect(manifestRow?.cells).not.toContain('AC-007');
    // AC-010 rehearsals and AC-011 signals are binding now.
    expect(
      evaluateActivationPreconditions({
        tcb: HEALTHY,
        rows: [],
        rehearsals: ALL_REHEARSED.slice(0, 2),
      }).reasons,
    ).toEqual(['REHEARSAL_MISSING']);
    const bad = [
      ...TYPED_OFFLINE_SIGNALS,
      { metric: 'x_total', owner: '', threshold: 't', runbook: 'r' },
    ];
    expect(
      evaluateActivationPreconditions({
        tcb: HEALTHY,
        rows: [],
        rehearsals: ALL_REHEARSED,
        signals: bad,
      }).reasons,
    ).toEqual(['SIGNAL_DEFECT']);
    expect(
      evaluateActivationPreconditions({
        tcb: HEALTHY,
        rows: [],
        rehearsals: ALL_REHEARSED,
      }).allow,
    ).toBe(true);
    const faulted = evaluateActivationPreconditions({
      tcb: FAULTED,
      rows: [],
      rehearsals: ALL_REHEARSED,
    });
    expect(faulted.reasons).toEqual(['TCB_FAULT']);
    expect(faulted.controls).toEqual(
      expect.objectContaining({
        activate: false,
        emergency_disable: true,
        reconcile_initiated: true,
      }),
    );
  });
});
