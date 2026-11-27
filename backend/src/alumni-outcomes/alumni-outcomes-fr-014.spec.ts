/**
 * FR-014 (BP-BLUEPRINT-0733-001): every enabled journey's verification matrix
 * covers all cases with expected result, signal, containment and recovery;
 * a gap blocks enablement.
 */
import {
  ALUMNI_RECOVERY_MATRIX,
  ENABLED_ALUMNI_JOURNEYS,
  journeyEnablable,
  matrixGaps,
  RECOVERY_CASES,
} from './alumni-recovery-matrix';

describe('FR-014 recovery verification matrix', () => {
  it('names all thirteen FR-014 cases', () => {
    expect(RECOVERY_CASES).toHaveLength(13);
  });

  it('no alumni journey is enabled, and none could be: every journey has gaps', () => {
    expect(ENABLED_ALUMNI_JOURNEYS).toEqual([]);
    for (const journey of Object.keys(ALUMNI_RECOVERY_MATRIX)) {
      expect(journeyEnablable(journey)).toBe(false);
    }
  });

  it('existing proofs are recorded; the rest are explicit gaps', () => {
    const gaps = matrixGaps('EVENT_REGISTRATION');
    expect(gaps).not.toContain('EVENT_CAPACITY_RACE');
    expect(gaps).toEqual(
      expect.arrayContaining([
        'FIELD_WITHDRAWAL',
        'IDENTITY_REPLAY',
        'REFUND_AND_CORRECTION',
        'ABUSIVE_POSTING_AND_MODERATION_APPEAL',
        'DEVICE_LOSS',
      ]),
    );
    expect(matrixGaps('UNKNOWN_JOURNEY')).toEqual([...RECOVERY_CASES]);
  });

  it('a row without a proof reference counts as a gap', () => {
    const proof = {
      expected: 'e',
      signal: 's',
      containment: 'c',
      recovery: 'r',
      proof_ref: null,
    };
    const full = Object.fromEntries(
      RECOVERY_CASES.map((c) => [c, { ...proof, proof_ref: 'x' }]),
    );
    expect(journeyEnablable('J', { J: full })).toBe(true);
    expect(journeyEnablable('J', { J: { ...full, DEVICE_LOSS: proof } })).toBe(
      false,
    );
  });

  it('every enabled journey (none today) would have a gap-free matrix', () => {
    const enabledWithGaps = ENABLED_ALUMNI_JOURNEYS.filter(
      (journey) => matrixGaps(journey).length > 0,
    );
    expect(enabledWithGaps).toEqual([]);
    for (const journey of ENABLED_ALUMNI_JOURNEYS) {
      expect(matrixGaps(journey)).toEqual([]);
    }
  });
});
