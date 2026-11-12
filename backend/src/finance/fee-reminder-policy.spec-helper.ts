import * as dispatchGate from './fee-reminder-dispatch-gate.helper';

/**
 * Test-only: FR-013 (feature 18) keeps reminder dispatch closed until an
 * approved reminder policy exists, and none does yet (OQ-S18-LEGACY-003), so
 * `assertFeeReminderDispatchPermitted` always refuses. Specs that pin the
 * retained dispatch mechanics (claims, recipients, logs) register this inside
 * their describe to stand in for that approved policy. The closed gate itself
 * is asserted separately in each spec without this helper.
 */
export function withApprovedReminderPolicy(): { withdraw(): void } {
  let spy: jest.SpyInstance | undefined;
  beforeEach(() => {
    spy = jest
      .spyOn(dispatchGate, 'assertFeeReminderDispatchPermitted')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy?.mockRestore());
  /** Re-close the gate inside one test (restore the real refusal). */
  return { withdraw: () => spy?.mockRestore() };
}
