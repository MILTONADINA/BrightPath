import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { TERTIARY_ATTENDANCE_RULE_CATALOGUE_ENTRIES as ROWS } from './tertiary-attendance-rules.entries';

describe('J148 and J149 catalogue rows', () => {
  it('are listed once, as in the fragment', () => {
    for (const row of ROWS)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.catalogue_operation_id === row.catalogue_operation_id,
        ),
      ).toEqual([row]);
  });

  it('are disabled and cite their own pending ids', () => {
    expect(ROWS).toHaveLength(6);
    expect(ROWS.every((row) => row.deny_only === true)).toBe(true);
    expect(new Set(ROWS.map((row) => row.requirement_id))).toEqual(
      new Set([
        'BP-TERTIARY-ATTENDANCE-RULE-001',
        'BP-TERTIARY-ENGAGEMENT-DEFINITION-001',
      ]),
    );
  });
});
