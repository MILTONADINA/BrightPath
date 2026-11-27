/**
 * FR-016 (BP-GLOBAL-AC-013): every row carries BP_GLOBAL_AC_001..012 =
 * PENDING and 013 = APPLIES; a PENDING cell blocks activation in every
 * profile until APPLIES or N/A:<receipt>; N/A is never inferred.
 */
import {
  ALUMNI_OUTCOMES_REGISTER,
  cellDischarged,
  GLOBAL_AC_COLUMNS,
  isRowActivatable,
  rowActivationBlockers,
} from './alumni-outcomes-register';
import {
  ALUMNI_OUTCOMES_GRANTS,
  rolesHoldAlumniOutcomesCapability,
} from '../common/capabilities/alumni-outcomes.capabilities';

describe('FR-016 register cells gate activation', () => {
  it('all eight rows: 001..012 PENDING, 013 APPLIES', () => {
    const rows = Object.keys(ALUMNI_OUTCOMES_REGISTER);
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      const cells =
        ALUMNI_OUTCOMES_REGISTER[row as keyof typeof ALUMNI_OUTCOMES_REGISTER];
      expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');
      expect(
        GLOBAL_AC_COLUMNS.slice(0, 12).every((c) => cells[c] === 'PENDING'),
      ).toBe(true);
      expect(rowActivationBlockers(row)).toHaveLength(12);
      expect(isRowActivatable(row)).toBe(false);
    }
  });

  it('only APPLIES or N/A with a receipt discharges a cell', () => {
    expect(cellDischarged('APPLIES')).toBe(true);
    expect(cellDischarged('N/A:DR-2026-11-01/receipt')).toBe(true);
    expect(cellDischarged('N/A:')).toBe(false);
    expect(cellDischarged('PENDING')).toBe(false);
    expect(cellDischarged(undefined)).toBe(false);
  });

  it('an unknown row is fully blocked', () => {
    expect(rowActivationBlockers('BP-BLUEPRINT-9999-001')).toEqual([
      ...GLOBAL_AC_COLUMNS,
    ]);
  });

  it('a fully discharged row would be activatable (mutation anchor)', () => {
    const discharged = Object.fromEntries(
      GLOBAL_AC_COLUMNS.map((c) => [c, 'APPLIES']),
    );
    expect(isRowActivatable('R', { R: discharged as never })).toBe(true);
  });

  it('capability grants are deny-by-default (OWNER-GRANT-001 undecided)', () => {
    expect(ALUMNI_OUTCOMES_GRANTS).toEqual({});
    expect(
      rolesHoldAlumniOutcomesCapability(
        ['admin', 'principal'],
        'alumni.outcomes.metric.read',
      ),
    ).toBe(false);
    expect(
      rolesHoldAlumniOutcomesCapability(
        ['admin'],
        'alumni.outcomes.metric.read',
        {
          admin: ['alumni.outcomes.metric.read'],
        },
      ),
    ).toBe(true);
  });
});
