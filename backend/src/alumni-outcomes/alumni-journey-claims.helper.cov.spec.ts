import {
  effectAuthorized,
  evaluateCompletionClaim,
  evaluateReleaseClaim,
  selectJourneyMode,
} from './alumni-journey-claims.helper';

const evidence = {
  journey: 'directory',
  surface: 'NATIVE',
  mode: 'CONNECTED_ONLY' as const,
  admitted_in_profile: 'profile-1',
  consent_evidence_ref: 'c',
  privacy_evidence_ref: 'p',
  recovery_evidence_ref: 'r',
  provider_evidence_refs: ['prov'],
  merchant_evidence_ref: 'm',
  cache_max_age_seconds: null,
  cache_signature_ref: null,
};

describe('alumni journey claim edges', () => {
  it('rejects appearance, a missing provider and a missing merchant', () => {
    const decision = evaluateReleaseClaim(
      'MPESA_DONATION',
      [
        {
          ...evidence,
          provider_evidence_refs: [],
          merchant_evidence_ref: null,
        },
        { ...evidence, admitted_in_profile: null },
      ],
      ['RESPONSIVE_PORTAL'],
    );
    expect(decision.supported).toBe(false);
    expect(decision.reasons).toEqual(
      expect.arrayContaining([
        'APPEARANCE_IS_NOT_EVIDENCE',
        'PROVIDER_EVIDENCE_MISSING:directory',
        'MERCHANT_EVIDENCE_MISSING:directory',
      ]),
    );
  });

  it('supports completion only with every evidence ref and no appearance basis', () => {
    expect(
      evaluateCompletionClaim({
        consent_evidence_ref: 'c',
        privacy_evidence_ref: 'p',
        money_evidence_ref: 'm',
        release_evidence_ref: 'r',
      }).status,
    ).toBe('SUPPORTED');
    expect(
      evaluateCompletionClaim({ basis: ['POPULATED_SCREENS'] }).missing,
    ).toContain('APPEARANCE_IS_NOT_EVIDENCE');
  });

  it('keeps an unsigned or over-long cache on the connected path', () => {
    expect(
      selectJourneyMode({
        ...evidence,
        mode: 'SIGNED_CACHE',
        cache_max_age_seconds: 10,
        cache_signature_ref: 'sig',
      }),
    ).toBe('SIGNED_CACHE');
    expect(
      selectJourneyMode({
        ...evidence,
        mode: 'SIGNED_CACHE',
        cache_max_age_seconds: 0,
        cache_signature_ref: 'sig',
      }),
    ).toBe('CONNECTED_ONLY');
    expect(
      selectJourneyMode({
        ...evidence,
        mode: 'SIGNED_CACHE',
        cache_max_age_seconds: 10,
      }),
    ).toBe('CONNECTED_ONLY');
  });

  it('authorizes an effect from the server or an admitted offline operation', () => {
    expect(
      effectAuthorized({
        effect: 'DIRECTORY',
        operation: 'read',
        serverAuthorityCurrent: true,
        holdsCachedProjection: true,
      }),
    ).toBe(true);
    expect(
      effectAuthorized({
        effect: 'PAYMENT',
        operation: 'send',
        serverAuthorityCurrent: false,
        holdsCachedProjection: true,
      }),
    ).toBe(false);
    expect(
      effectAuthorized({
        effect: 'PAYMENT',
        operation: 'send',
        serverAuthorityCurrent: false,
        holdsCachedProjection: false,
        admitted: ['PAYMENT:send'],
      }),
    ).toBe(true);
  });
});
