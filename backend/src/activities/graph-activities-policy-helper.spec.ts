import {
  decideEventChange,
  decideMediaPublish,
  decideParticipation,
  decideRecognitionPublish,
  decideResultCorrection,
} from './graph-activities-policy-helper';
import { ErrorCode } from '../common/errors/error-codes';

/** D2 pure decision table (features/feature-03-activities.md, FR-002 to FR-006). */
describe('FR-002 policy: participation refusal precedence', () => {
  it('FR-002: consent is checked before custody and eligibility', () => {
    expect(
      decideParticipation({
        consent: 'MISSING',
        custody: 'UNRESOLVED',
        learnerActiveInLeaf: false,
      }),
    ).toEqual({
      allowed: false,
      code: ErrorCode.ACTIVITY_CONSENT_MISSING,
    });
  });

  it('FR-002: unresolved custody is never treated as consented', () => {
    expect(
      decideParticipation({
        consent: 'GRANTED',
        custody: 'UNRESOLVED',
        learnerActiveInLeaf: true,
      }),
    ).toEqual({
      allowed: false,
      code: ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED,
    });
  });

  it('FR-002: all three facts present allow participation', () => {
    expect(
      decideParticipation({
        consent: 'GRANTED',
        custody: 'RESOLVED',
        learnerActiveInLeaf: true,
      }),
    ).toEqual({ allowed: true });
  });
});

describe('FR-003 policy: schedule base version', () => {
  it('FR-003: a base version other than the current one is a stale base', () => {
    expect(decideEventChange({ baseVersion: 1, currentVersion: 2 })).toEqual({
      allowed: false,
      code: ErrorCode.ACTIVITY_STALE_BASE_VERSION,
    });
    expect(decideEventChange({ baseVersion: 2, currentVersion: 2 })).toEqual({
      allowed: true,
    });
  });
});

describe('FR-004 policy: correction authority and source', () => {
  it('FR-004: a non-configured corrector is refused even against the current source', () => {
    expect(
      decideResultCorrection({
        isConfiguredCorrector: false,
        sourceVersion: 1,
        currentVersion: 1,
      }),
    ).toEqual({
      allowed: false,
      code: ErrorCode.ACTIVITY_CORRECTOR_REQUIRED,
    });
  });

  it('FR-004: the configured corrector against a superseded source is a stale source', () => {
    expect(
      decideResultCorrection({
        isConfiguredCorrector: true,
        sourceVersion: 1,
        currentVersion: 2,
      }),
    ).toEqual({
      allowed: false,
      code: ErrorCode.ACTIVITY_STALE_SOURCE,
    });
  });
});

describe('FR-005 policy: recognition consent and audience', () => {
  it('FR-005: no granted audience on record fails closed as AUDIENCE_WIDENED', () => {
    expect(
      decideRecognitionPublish({
        consent: 'GRANTED',
        requestedAudience: 'guardians-of-participants',
        grantedAudience: null,
      }),
    ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_AUDIENCE_WIDENED });
  });

  it('FR-005: revoked consent is refused before the audience is considered', () => {
    expect(
      decideRecognitionPublish({
        consent: 'REVOKED',
        requestedAudience: 'public',
        grantedAudience: 'guardians-of-participants',
      }),
    ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_CONSENT_REVOKED });
  });
});

describe('FR-006 policy: media consent, scan and audience', () => {
  it('FR-006: an unusable scan denies even with consent granted', () => {
    expect(
      decideMediaPublish({
        consent: 'GRANTED',
        scan: 'PENDING',
        requestedAudience: 'guardians-of-participants',
        grantedAudience: 'guardians-of-participants',
      }),
    ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_SCAN_UNUSABLE });
  });

  it('FR-006: usable scan, granted consent and the granted audience allow publication', () => {
    expect(
      decideMediaPublish({
        consent: 'GRANTED',
        scan: 'USABLE',
        requestedAudience: 'guardians-of-participants',
        grantedAudience: 'guardians-of-participants',
      }),
    ).toEqual({ allowed: true });
  });
});
