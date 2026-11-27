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
  ADMITTED_REHEARSAL_RECORDS,
  TYPED_OFFLINE_BOUND_ROWS,
  evaluateActivationPreconditions,
} from './release-activation-preconditions.helper';
import {
  RELEASE_SIGNALS_REFUSED,
  assertReleaseSignals,
} from './release-signals-startup.helper';
import { ReleaseControlService } from './release-control.service';
import { ErrorCode } from '../common/errors/error-codes';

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

describe('BPA-TYPED-OFFLINE FR-014 activation preconditions', () => {
  it('binds all four register rows and admits no rehearsal evidence today', () => {
    expect(TYPED_OFFLINE_BOUND_ROWS).toHaveLength(4);
    expect(ADMITTED_REHEARSAL_RECORDS).toHaveLength(0);
  });

  it('denies activation while any bound row has PENDING global-AC cells', () => {
    const v = evaluateActivationPreconditions({
      tcb: HEALTHY,
      rehearsals: ALL_REHEARSED,
    });
    expect(v.allow).toBe(false);
    expect(v.reasons).toContain('GLOBAL_AC_PENDING');
    const blueprint = v.refusals.find(
      (r) => r.row_id === 'BP-BLUEPRINT-0017-001',
    );
    expect(blueprint?.cells).toHaveLength(12);
    const tcbRow = v.refusals.find((r) => r.row_id === 'BP-RELEASE-TCB-001');
    expect(tcbRow?.cells).toEqual(
      expect.arrayContaining(['AC-001', 'AC-008', 'AC-009']),
    );
    expect(tcbRow?.cells).not.toContain('AC-007');
  });

  it('denies an UNKNOWN_ROW with a typed reason', () => {
    const v = evaluateActivationPreconditions({
      tcb: HEALTHY,
      rows: ['BP-NOT-A-ROW'],
      rehearsals: ALL_REHEARSED,
    });
    expect(v.allow).toBe(false);
    expect(v.refusals).toEqual([
      { reason: 'UNKNOWN_ROW', row_id: 'BP-NOT-A-ROW' },
    ]);
  });

  it('denies activation when rehearsals are missing', () => {
    const v = evaluateActivationPreconditions({
      tcb: HEALTHY,
      rows: [],
      rehearsals: ALL_REHEARSED.slice(0, 2),
    });
    expect(v.reasons).toEqual(['REHEARSAL_MISSING']);
    expect(v.refusals[0].paths).toEqual(['FEATURE_DISABLE']);
  });

  it('allows only when rows, rehearsals, signals and TCB are all clean', () => {
    const v = evaluateActivationPreconditions({
      tcb: HEALTHY,
      rows: [],
      rehearsals: ALL_REHEARSED,
    });
    expect(v.allow).toBe(true);
    expect(v.controls.activate).toBe(true);
  });

  it('fails activation closed under a TCB fault while disable and reconciliation stay available', () => {
    const v = evaluateActivationPreconditions({
      tcb: FAULTED,
      rows: [],
      rehearsals: ALL_REHEARSED,
    });
    expect(v.allow).toBe(false);
    expect(v.reasons).toEqual(['TCB_FAULT']);
    expect(v.refusals[0].faults).toEqual(['CLOCK_SOURCE:CLOCK_SKEWED']);
    expect(v.controls).toEqual(
      expect.objectContaining({
        activate: false,
        admit: false,
        rollback: false,
        emergency_disable: true,
        reconcile_initiated: true,
      }),
    );
  });

  it('denies activation and fails startup closed on a signal without owner/threshold/runbook', () => {
    const bad = [
      ...TYPED_OFFLINE_SIGNALS,
      { metric: 'x_total', owner: '', threshold: 't', runbook: 'r' },
    ];
    const v = evaluateActivationPreconditions({
      tcb: HEALTHY,
      rows: [],
      rehearsals: ALL_REHEARSED,
      signals: bad,
    });
    expect(v.reasons).toEqual(['SIGNAL_DEFECT']);
    expect(() => assertReleaseSignals(bad)).toThrow(RELEASE_SIGNALS_REFUSED);
    expect(() => assertReleaseSignals()).not.toThrow();
  });

  it('ReleaseControlService.activate writes a DENIED receipt carrying the precondition reasons', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'r1',
          manifest_id: null,
          generation: null,
          created_at: new Date(0),
          ...data,
        }),
      );
    const prisma = {
      release_admission_receipts: {
        findUnique: jest.fn().mockResolvedValue(null),
        create,
      },
      release_profile_manifests: {
        findUnique: jest
          .fn()
          .mockResolvedValue({
            manifest_id: 'm-1',
            generation: 1,
            signer_set: ['k'],
          }),
      },
      release_control_state: {
        findUnique: jest
          .fn()
          .mockResolvedValue({
            id: 1,
            active_generation: 0,
            active_manifest_id: null,
          }),
        updateMany: jest.fn(),
      },
    };
    const service = new ReleaseControlService(
      prisma as never,
      { clearLocal: jest.fn() } as never,
    );
    await expect(
      service.activate(
        {
          intent_id: '44444444-4444-4444-8444-444444444444',
          manifest_id: 'm-1',
          expected_prior_generation: 0,
        } as never,
        'operator-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE });
    const reasons = create.mock.calls[0][0].data.reasons as string[];
    expect(reasons).toEqual(
      expect.arrayContaining(['GLOBAL_AC_PENDING', 'REHEARSAL_MISSING']),
    );
    expect(prisma.release_control_state.updateMany).not.toHaveBeenCalled();
  });
});
