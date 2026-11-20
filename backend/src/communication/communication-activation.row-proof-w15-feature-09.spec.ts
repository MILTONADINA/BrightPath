import {
  COMMUNICATION_PENDING_CELLS,
  COMMUNICATION_PILOT_ROWS,
  GLOBAL_ACCEPTANCE_CELLS,
  communicationRowActivatable,
  communicationRowCells,
} from './communication-activation.register';

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-013) over the real activation
 * register: per-row applicability, never a wildcard, and PENDING cells that
 * never read as satisfied.
 */
describe('feature 09 FR-026 register row proof', () => {
  it('BP-GLOBAL-AC-013 FR-026 NOT_PROVEN (the "a PENDING cell blocks activation of its row" clause has no runtime consumer: no release-activation path consults the register, so activation is only denied by the register helper itself): all 21 rows carry 13 explicit cells, the six atomic rows pending only AC-005/AC-006, the fifteen others pending AC-001..012, and every row is unactivatable', () => {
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
    }

    // An unknown row is neither a wildcard nor activatable.
    expect(communicationRowCells('BP-COMMS-UNKNOWN-001')).toBeNull();
    expect(communicationRowActivatable('BP-COMMS-UNKNOWN-001')).toBe(false);
  });
});
