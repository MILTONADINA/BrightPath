import {
  decideRecognitionFields,
  type AwardDecisionRecord,
  type IssuerDisclosurePolicy,
} from './recognition-disclosure.helper';

/**
 * FR-025 / US-90.13 (BP-BLUEPRINT-0591-001): a recognition field appears on the
 * transcript only with an approved award, granted consent and an issuer
 * disclosure policy that names the field. Completion implies nothing.
 */
describe('FR-025 recognition fields on a transcript', () => {
  const policy: IssuerDisclosurePolicy = {
    issuer_id: 'issuer-1',
    schema_version: 1,
    disclosed_recognition_fields: ['HONOURS_FIRST'],
  };

  const award = (
    overrides: Partial<AwardDecisionRecord> = {},
  ): AwardDecisionRecord => ({
    award_code: 'HONOURS_FIRST',
    status: 'approved',
    consent: 'granted',
    ...overrides,
  });

  it('FR-025 publishes a field only when award, consent and disclosure policy all permit it', () => {
    const decision = decideRecognitionFields({ awards: [award()], policy });
    expect(decision).toEqual({ published: ['HONOURS_FIRST'], withheld: [] });
  });

  it('FR-025 withholds a held award whose disclosure policy does not authorize the field', () => {
    const decision = decideRecognitionFields({
      awards: [award({ award_code: 'DEAN_LIST' })],
      policy,
    });
    expect(decision.published).toEqual([]);
    expect(decision.withheld).toEqual([
      { award_code: 'DEAN_LIST', reason: 'disclosure_not_authorized' },
    ]);
  });

  it('US-90.13 keeps a held award off the transcript when disclosure is not authorized', () => {
    // The award record still exists and is unchanged: this is the private projection that persists.
    const held = award({ award_code: 'DEAN_LIST' });
    const decision = decideRecognitionFields({ awards: [held], policy });
    expect(decision.published).toEqual([]);
    expect(decision.withheld).toEqual([
      { award_code: 'DEAN_LIST', reason: 'disclosure_not_authorized' },
    ]);
    expect(held).toEqual(award({ award_code: 'DEAN_LIST' }));
  });

  it('FR-025 publishes nothing without an approved award, even for a completed programme', () => {
    const decision = decideRecognitionFields({
      awards: [award({ status: 'pending' })],
      policy,
    });
    expect(decision.published).toEqual([]);
    expect(decision.withheld[0].reason).toBe('no_approved_award');
  });

  it('FR-025 never publishes without the learner’s granted consent', () => {
    const decision = decideRecognitionFields({
      awards: [award({ consent: 'not_recorded' })],
      policy,
    });
    expect(decision.withheld[0].reason).toBe('consent_not_granted');
  });

  it('FR-025 withdrawn approval or withdrawn consent blocks new disclosure', () => {
    expect(
      decideRecognitionFields({
        awards: [award({ status: 'withdrawn' })],
        policy,
      }).published,
    ).toEqual([]);
    expect(
      decideRecognitionFields({
        awards: [award({ consent: 'withdrawn' })],
        policy,
      }).published,
    ).toEqual([]);
  });

  it('FR-025 refuses all recognition when no issuer disclosure policy is configured', () => {
    const decision = decideRecognitionFields({
      awards: [award()],
      policy: null,
    });
    expect(decision.published).toEqual([]);
    expect(decision.withheld[0].reason).toBe('policy_not_configured');
  });
});
