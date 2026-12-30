/**
 * FR-013 (BP-BLUEPRINT-0733-001): each enabled journey selects
 * connected-only or a bounded signed cached projection; an effect without
 * current server authority refuses unless that exact typed offline operation
 * is admitted; cache possession supplies no authority.
 */
import {
  ADMITTED_ALUMNI_OFFLINE_OPERATIONS,
  ALUMNI_EFFECTS,
  effectAuthorized,
  JourneyEvidence,
  MAX_SIGNED_CACHE_AGE_SECONDS,
  selectJourneyMode,
} from './alumni-journey-claims.helper';

const BASE: JourneyEvidence = {
  journey: 'DIRECTORY',
  surface: 'PORTAL',
  mode: 'SIGNED_CACHE',
  admitted_in_profile: null,
  provider_evidence_refs: [],
  merchant_evidence_ref: null,
  consent_evidence_ref: null,
  privacy_evidence_ref: null,
  recovery_evidence_ref: null,
  cache_max_age_seconds: 3600,
  cache_signature_ref: 'SIG-1',
};

describe('FR-013 connected-only vs bounded signed cache', () => {
  it('a bounded, signed cache is SIGNED_CACHE', () => {
    expect(selectJourneyMode(BASE)).toBe('SIGNED_CACHE');
  });

  it.each([
    ['unsigned', { cache_signature_ref: null }],
    ['unbounded', { cache_max_age_seconds: null }],
    ['over-long', { cache_max_age_seconds: MAX_SIGNED_CACHE_AGE_SECONDS + 1 }],
  ])('a %s cache collapses to CONNECTED_ONLY', (_label, patch) => {
    expect(selectJourneyMode({ ...BASE, ...patch })).toBe('CONNECTED_ONLY');
  });

  it('no alumni offline operation is admitted today', () => {
    expect(ADMITTED_ALUMNI_OFFLINE_OPERATIONS).toEqual([]);
  });

  it.each(ALUMNI_EFFECTS.map((e) => [e]))(
    '%s without server authority refuses even while holding a cache',
    (effect) => {
      expect(
        effectAuthorized({
          effect,
          operation: 'any',
          serverAuthorityCurrent: false,
          holdsCachedProjection: true,
        }),
      ).toBe(false);
    },
  );

  it('only the exact typed admitted operation may run offline', () => {
    const admitted = ['CAPACITY:register'];
    expect(
      effectAuthorized({
        effect: 'CAPACITY',
        operation: 'register',
        serverAuthorityCurrent: false,
        holdsCachedProjection: false,
        admitted,
      }),
    ).toBe(true);
    expect(
      effectAuthorized({
        effect: 'CAPACITY',
        operation: 'cancel',
        serverAuthorityCurrent: false,
        holdsCachedProjection: true,
        admitted,
      }),
    ).toBe(false);
  });
});
