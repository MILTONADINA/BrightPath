import { buildIntakeProvenance } from './conduct-intake-provenance.policy';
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
 * FR-004 — intake provenance is minimal, stored as reported, and a criminal or
 * external-outcome label is denied without a current referral authority.
 * FR-001 — intake yields learner status "allegation" and never a finding.
 */
describe('FR-004 intake provenance and label denial', () => {
  const base = {
    reporterUserId: '11111111-1111-4111-8111-111111111111',
    reporterContactPermitted: true,
    narrative: '  Student shoved a peer in the corridor.  ',
    occurredAt: '2026-11-09T13:15:00+02:00',
    reportedAt: '2026-11-09T15:00:00Z',
    schoolTimeZone: 'Africa/Nairobi',
    vocabularyVersion: 'vocab-2026.1',
    policyVersion: 'conduct-policy-7',
  };

  it('stores the narrative verbatim with normalised instants and school tz', () => {
    const provenance = buildIntakeProvenance(base);

    expect(provenance.narrative).toBe(base.narrative);
    expect(provenance.occurredAtInstant).toBe('2026-11-09T11:15:00.000Z');
    expect(provenance.reportedAtInstant).toBe('2026-11-09T15:00:00.000Z');
    expect(provenance.schoolTimeZone).toBe('Africa/Nairobi');
    expect(provenance.vocabularyVersion).toBe('vocab-2026.1');
    expect(provenance.policyVersion).toBe('conduct-policy-7');
    expect(provenance.triage).toBe('pending');
  });

  it('keeps the learner-facing status at allegation, never a finding', () => {
    const provenance = buildIntakeProvenance(base);

    expect(provenance.learnerStatus).toBe('allegation');
    expect(provenance).not.toHaveProperty('finding');
    expect(provenance).not.toHaveProperty('sanction');
  });

  it.each(['criminal', 'Police', 'ARREST', 'external_outcome'])(
    'denies the %s label without a current referral authority',
    (label) => {
      expect(codeOf(() => buildIntakeProvenance({ ...base, label }))).toBe(
        'LABEL_DENIED',
      );
    },
  );

  it('allows the criminal label only with a current referral authority', () => {
    expect(() =>
      buildIntakeProvenance({
        ...base,
        label: 'criminal',
        referralAuthorityCurrent: true,
      }),
    ).not.toThrow();
  });

  it('refuses an external referral requested inside intake without authority', () => {
    expect(
      codeOf(() =>
        buildIntakeProvenance({ ...base, externalReferralRequested: true }),
      ),
    ).toBe('EXTERNAL_REFERRAL_UNAUTHORIZED');
  });

  it('refuses an invalid school time zone and an unparseable instant', () => {
    expect(
      codeOf(() =>
        buildIntakeProvenance({ ...base, schoolTimeZone: 'Mars/Olympus' }),
      ),
    ).toBe('INVALID_TIME_ZONE');
    expect(
      codeOf(() =>
        buildIntakeProvenance({ ...base, occurredAt: 'not-a-date' }),
      ),
    ).toBe('INVALID_INSTANT');
  });

  it('refuses an incident dated after its report', () => {
    expect(
      codeOf(() =>
        buildIntakeProvenance({
          ...base,
          occurredAt: '2026-11-10T00:00:00Z',
          reportedAt: '2026-11-09T00:00:00Z',
        }),
      ),
    ).toBe('INVALID_INSTANT');
  });

  it('refuses intake missing a narrative or policy version', () => {
    expect(
      codeOf(() => buildIntakeProvenance({ ...base, narrative: ' ' })),
    ).toBe('MISSING_PROVENANCE');
    expect(
      codeOf(() => buildIntakeProvenance({ ...base, policyVersion: '' })),
    ).toBe('MISSING_PROVENANCE');
  });
});
