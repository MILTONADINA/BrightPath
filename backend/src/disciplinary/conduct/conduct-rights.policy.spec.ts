import {
  assertRestorativeVoluntary,
  assertRightsGovern,
} from './conduct-rights.policy';
import { ConductGateError } from './conduct-errors';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

/**
 * FR-017 — current rights and safeguarding policy governs; local custom cannot
 * bypass disability rights, safe advocacy or safeguarding escalation; restorative
 * participation is voluntary and non-retaliatory.
 * US-60.7 — local custom cannot bypass rights or force restorative practice.
 */
describe('FR-017 rights and safeguarding govern over local custom', () => {
  it.each([
    'disability_accommodation',
    'safe_advocacy',
    'safeguarding_escalation',
  ])('refuses local custom that bypasses %s', (right) => {
    expect(
      codeOf(() =>
        assertRightsGovern({ protectedRight: right, invokedLocalCustom: true }),
      ),
    ).toBe('LOCAL_CUSTOM_BYPASS');
  });

  it('does not refuse an ordinary request with no protected right', () => {
    expect(() =>
      assertRightsGovern({ protectedRight: null, invokedLocalCustom: true }),
    ).not.toThrow();
  });

  it('refuses a required restorative process', () => {
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({
          participation: 'required',
          restorativeOptionAvailable: true,
          declinedPreviously: false,
          retaliatedAfterDecline: false,
        }),
      ),
    ).toBe('RESTORATIVE_COERCED');
  });

  it('refuses retaliation for having declined restorative participation', () => {
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({
          participation: 'voluntary',
          restorativeOptionAvailable: true,
          declinedPreviously: true,
          retaliatedAfterDecline: true,
        }),
      ),
    ).toBe('RETALIATION');
  });

  it('allows voluntary, non-retaliatory restorative participation', () => {
    expect(() =>
      assertRestorativeVoluntary({
        participation: 'voluntary',
        restorativeOptionAvailable: true,
        declinedPreviously: true,
        retaliatedAfterDecline: false,
      }),
    ).not.toThrow();
  });
});
