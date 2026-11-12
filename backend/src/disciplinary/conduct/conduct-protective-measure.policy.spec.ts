import {
  assertProtectiveMeasure,
  excludeProtectiveMeasures,
  protectiveMeasuresNeedingEscalation,
  protectiveStatusAt,
  type ProtectiveMeasure,
} from './conduct-protective-measure.policy';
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

const measure = (): ProtectiveMeasure =>
  assertProtectiveMeasure({
    id: 'pm-1',
    action: 'supervised_contact',
    safetyAuthorityId: 'safety-1',
    createdAt: '2026-11-10T08:00:00Z',
    expiresAt: '2026-11-12T08:00:00Z',
    reviewBy: '2026-11-11T08:00:00Z',
  });

/**
 * FR-002 / US-60.2 — an emergency protective measure is distinct, time-bounded,
 * owned by a named safety authority, escalates when overdue and is never a
 * finding or sanction.
 */
describe('FR-002 emergency protective measure is not punishment', () => {
  it('creates a measure with an expiry, review-by and named authority', () => {
    const created = measure();
    expect(created).toMatchObject({
      kind: 'protective_measure',
      safetyAuthorityId: 'safety-1',
      expiresAt: '2026-11-12T08:00:00Z',
      reviewBy: '2026-11-11T08:00:00Z',
    });
  });

  it('refuses an action outside the least-restrictive approved list', () => {
    expect(
      codeOf(() =>
        assertProtectiveMeasure({
          ...measure(),
          action: 'expulsion',
        }),
      ),
    ).toBe('PROTECTIVE_MEASURE_INVALID');
  });

  it('refuses a measure with no safety authority', () => {
    expect(
      codeOf(() =>
        assertProtectiveMeasure({
          ...measure(),
          safetyAuthorityId: ' ',
        }),
      ),
    ).toBe('PROTECTIVE_MEASURE_INVALID');
  });

  it('refuses a review-by after expiry', () => {
    expect(
      codeOf(() =>
        assertProtectiveMeasure({
          ...measure(),
          reviewBy: '2026-11-13T08:00:00Z',
        }),
      ),
    ).toBe('PROTECTIVE_MEASURE_INVALID');
  });

  it('escalates for independent review when the review is overdue', () => {
    expect(
      protectiveStatusAt(measure(), new Date('2026-11-11T09:00:00Z')),
    ).toBe('review_overdue');
  });

  it('escalates when the measure has expired', () => {
    expect(
      protectiveStatusAt(measure(), new Date('2026-11-12T09:00:00Z')),
    ).toBe('expired');
  });

  it('stays active before the review time and needs no escalation', () => {
    const now = new Date('2026-11-10T12:00:00Z');
    expect(protectiveStatusAt(measure(), now)).toBe('active');
    expect(protectiveMeasuresNeedingEscalation([measure()], now)).toEqual([]);
  });

  it('never appears in the finding or sanction lists', () => {
    const findingLike = { id: 'f-1', kind: 'finding' };
    const records = [findingLike, measure()];
    expect(excludeProtectiveMeasures(records)).toEqual([findingLike]);
  });
});
