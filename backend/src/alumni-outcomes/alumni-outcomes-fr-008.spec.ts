/**
 * FR-008 (BP-BLUEPRINT-0730-001): international chapters, virtual events and
 * wire settlement are separately scoped; wire settlement stays independently
 * disabled even when every prerequisite is present.
 */
import {
  evaluateWirePrerequisites,
  WIRE_PREREQUISITE_ELEMENTS,
  WIRE_SETTLEMENT_ENABLED,
  WirePrerequisiteRow,
} from './alumni-wire-prerequisite.helper';

const NOW = new Date('2026-11-10T00:00:00Z');
const FULL: WirePrerequisiteRow = {
  country_code: 'GB',
  currency: 'GBP',
  account_ownership_ref: 'ACC-1',
  compliance_ref: 'AML-1',
  fees_fx_ref: 'FX-1',
  callback_reconciliation_ref: 'CB-1',
  refund_recovery_ref: 'RF-1',
  verified_at: new Date('2026-11-01T00:00:00Z'),
  valid_until: new Date('2026-12-01T00:00:00Z'),
};
const REQUEST = { country_code: 'GB', currency: 'GBP', account_ref: 'ACC-1' };

describe('FR-008 wire settlement independently disabled', () => {
  it('the switch is a compile-time false, not an environment value', () => {
    expect(WIRE_SETTLEMENT_ENABLED).toBe(false);
  });

  it('every prerequisite present still denies with WIRE_SETTLEMENT_DISABLED only', () => {
    expect(evaluateWirePrerequisites(REQUEST, FULL, NOW)).toEqual([
      'WIRE_SETTLEMENT_DISABLED',
    ]);
  });

  it.each(WIRE_PREREQUISITE_ELEMENTS.map((e) => [e]))(
    'missing %s is named',
    (element) => {
      const reasons = evaluateWirePrerequisites(
        REQUEST,
        { ...FULL, [element]: null },
        NOW,
      );
      expect(reasons).toContain(`MISSING_${element.toUpperCase()}`);
    },
  );
});
