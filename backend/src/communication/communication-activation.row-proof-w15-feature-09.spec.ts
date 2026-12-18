import {
  COMMUNICATION_PENDING_CELLS,
  COMMUNICATION_PILOT_ROWS,
  GLOBAL_ACCEPTANCE_CELLS,
  communicationRowActivatable,
  communicationRowCells,
} from './communication-activation.register';
import { evaluateActivationPreconditions } from '../release-control/release-activation-preconditions.helper';
import { ReleaseControlService } from '../release-control/release-control.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

async function expectActivationRefused(id: string, pending: readonly string[]) {
  const pre = evaluateActivationPreconditions({
    rows: [id],
    tcb: {
      established: true,
      faults: [],
      product_operations_available: true,
      disable_path_available: true,
      reconciliation_available: true,
    },
  });
  expect(pre.refusals).toContainEqual({
    reason: 'COMMUNICATION_GLOBAL_AC_PENDING',
    row_id: id,
    cells: pending.map((cell) =>
      cell.replace('BP_GLOBAL_', '').replace('_', '-'),
    ),
  });
  expect(pre.controls.activate).toBe(false);

  // Catalogue is a configuration boundary, not a mock of the activation code.
  // These dormant bindings model a future compiled communication catalogue;
  // nothing is added to the production catalogue or admitted by this test.
  const entry = { ...RELEASE_CATALOGUE_ENTRIES[0], requirement_id: id };
  const create = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'receipt',
      created_at: new Date('2026-11-22T00:00:00Z'),
      ...data,
    }),
  );
  const prisma = {
    release_profile_manifests: {
      findUnique: jest.fn(async () => ({
        manifest_id: 'communication-profile',
        generation: 1,
        signer_set: [],
        operation_ids: [entry.catalogue_operation_id],
      })),
    },
    release_control_state: {
      findUnique: jest.fn(async () => ({ id: 1, active_generation: 0 })),
      updateMany: jest.fn(),
    },
    release_admission_receipts: {
      findUnique: jest.fn(async () => null),
      create,
    },
    $transaction: jest.fn(),
  };
  const disable = new ReleaseDisableStateService(prisma as never);
  const service = new ReleaseControlService(prisma as never, disable, [entry]);
  for (const action of ['activate', 'rollback'] as const) {
    await expect(
      service[action](
        {
          manifest_id: 'communication-profile',
          expected_prior_generation: 0,
          intent_id: `intent-${action}`,
        },
        'operator',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: expect.objectContaining({
          result: 'DENIED',
          reasons: expect.arrayContaining(['COMMUNICATION_GLOBAL_AC_PENDING']),
        }),
      }),
    });
  }
  expect(create).toHaveBeenCalledTimes(2);
  expect(prisma.release_control_state.updateMany).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
}

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-013) over the real activation
 * register: per-row applicability, never a wildcard, and PENDING cells that
 * never read as satisfied.
 */
describe('feature 09 FR-026 NOT_PROVEN (register cells and PENDING refusal only; the AC-001 to AC-012 implementation obligations, e.g. AC-011 signals with owner, threshold and runbook, are not exercised here) register row proof', () => {
  it('BP-GLOBAL-AC-013 FR-026 NOT_PROVEN (register cells and PENDING refusal only; the AC-001 to AC-012 implementation obligations, e.g. AC-011 signals with owner, threshold and runbook, are not exercised here): all 21 rows carry their exact applicability cells and PENDING blocks real activation and rollback with a durable refusal before any state change', async () => {
    const rows = Object.keys(COMMUNICATION_PENDING_CELLS);
    expect(rows).toHaveLength(21);
    const pilot = new Set<string>(COMMUNICATION_PILOT_ROWS);
    expect(pilot.size).toBe(6);

    for (const id of rows) {
      const cells = communicationRowCells(id);
      expect(Object.keys(cells ?? {})).toEqual([...GLOBAL_ACCEPTANCE_CELLS]);
      const expectedPending = pilot.has(id)
        ? ['BP_GLOBAL_AC_005', 'BP_GLOBAL_AC_006']
        : GLOBAL_ACCEPTANCE_CELLS.slice(0, 12);
      for (const cell of GLOBAL_ACCEPTANCE_CELLS) {
        expect({ id, cell, status: cells?.[cell] }).toEqual({
          id,
          cell,
          status: expectedPending.includes(cell) ? 'PENDING' : 'APPLIES',
        });
      }
      // No row is activatable while any of its cells is PENDING.
      expect({ id, activatable: communicationRowActivatable(id) }).toEqual({
        id,
        activatable: false,
      });
      await expectActivationRefused(id, expectedPending);
    }

    // An unknown row is neither a wildcard nor activatable.
    expect(communicationRowCells('BP-COMMS-UNKNOWN-001')).toBeNull();
    expect(communicationRowActivatable('BP-COMMS-UNKNOWN-001')).toBe(false);
  });
});
