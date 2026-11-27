import { ErrorCode } from '../common/errors/error-codes';
import {
  QrChallenge,
  QrLearnerContext,
  QrResponse,
  qrResponseAdmissible,
} from './tertiary-attendance-qr.helper';

const ch: QrChallenge = {
  challengeId: 'c1',
  tenantId: 't1',
  schoolId: 'o1',
  sessionId: 's1',
  offeringId: 'f1',
  issuerId: 'lect',
  issuerAuthorised: true,
  expiresAtIso: '2026-11-10T08:05:00Z',
};
const res: QrResponse = {
  challengeId: 'c1',
  tenantId: 't1',
  schoolId: 'o1',
  sessionId: 's1',
  offeringId: 'f1',
  learnerId: 'l1',
  authenticatedPrincipalId: 'l1',
  responseNonce: 'n1',
  receivedAtIso: '2026-11-10T08:01:00Z',
};
const ctx: QrLearnerContext = {
  enrolledLearnerIds: ['l1'],
  usedNonces: [],
  answeredLearnerIds: [],
  correctedLearnerIds: [],
  riskFlag: false,
};

describe('FR-011 QR challenge responses are one-use, scoped review evidence', () => {
  it('an enrolled authenticated one-use response enters review and records no presence', () => {
    const v = qrResponseAdmissible(ch, res, ctx);
    expect(v).toMatchObject({ outcome: 'review', recordsPresence: false });
  });

  it.each([
    ['tenant', { tenantId: 't2' }, 'scope_mismatch'],
    ['school', { schoolId: 'o2' }, 'scope_mismatch'],
    ['session', { sessionId: 's2' }, 'scope_mismatch'],
    ['offering', { offeringId: 'f2' }, 'scope_mismatch'],
    ['expired', { receivedAtIso: '2026-11-10T08:06:00Z' }, 'expired'],
    [
      'unauthenticated',
      { authenticatedPrincipalId: null },
      'not_authenticated_learner',
    ],
    [
      'another learner',
      { authenticatedPrincipalId: 'l2' },
      'not_authenticated_learner',
    ],
  ])('rejects %s', (_n, patch, reason) => {
    const v = qrResponseAdmissible(ch, { ...res, ...patch } as QrResponse, ctx);
    expect(v).toMatchObject({
      outcome: 'rejected',
      reason,
      code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
      recordsPresence: false,
    });
  });

  it('rejects an unauthorised issuer, replayed nonce, second answer and non-enrolled learner', () => {
    expect(
      qrResponseAdmissible({ ...ch, issuerAuthorised: false }, res, ctx),
    ).toMatchObject({ reason: 'issuer_unauthorised' });
    expect(
      qrResponseAdmissible(ch, res, { ...ctx, usedNonces: ['n1'] }),
    ).toMatchObject({ reason: 'replay' });
    expect(
      qrResponseAdmissible(ch, res, { ...ctx, answeredLearnerIds: ['l1'] }),
    ).toMatchObject({ reason: 'replay' });
    expect(
      qrResponseAdmissible(ch, res, { ...ctx, enrolledLearnerIds: [] }),
    ).toMatchObject({ reason: 'not_enrolled' });
  });
});
