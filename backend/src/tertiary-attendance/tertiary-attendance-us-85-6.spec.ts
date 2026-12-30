import { qrResponseAdmissible } from './tertiary-attendance-qr.helper';

describe('US-85.6 photographed and replayed QR challenges become reviewed evidence at most', () => {
  const ch = {
    challengeId: 'c1',
    tenantId: 't1',
    schoolId: 'o1',
    sessionId: 's1',
    offeringId: 'f1',
    issuerId: 'lect',
    issuerAuthorised: true,
    expiresAtIso: '2026-11-10T08:05:00Z',
  };
  const base = {
    challengeId: 'c1',
    tenantId: 't1',
    schoolId: 'o1',
    sessionId: 's1',
    offeringId: 'f1',
    learnerId: 'l2',
    authenticatedPrincipalId: 'l2',
    responseNonce: 'n2',
    receivedAtIso: '2026-11-10T08:02:00Z',
  };
  const ctx = {
    enrolledLearnerIds: ['l1', 'l2'],
    usedNonces: [],
    answeredLearnerIds: [],
    correctedLearnerIds: ['l2'],
    riskFlag: true,
  };

  it('an expired photographed challenge replayed by another learner records no presence', () => {
    const v = qrResponseAdmissible(
      ch,
      { ...base, receivedAtIso: '2026-11-10T09:00:00Z' },
      ctx,
    );
    expect(v.outcome).toBe('rejected');
    expect(v.recordsPresence).toBe(false);
  });

  it('a risky valid response stays review evidence and preserves the lecturer correction', () => {
    const v = qrResponseAdmissible(ch, base, ctx);
    expect(v).toMatchObject({
      outcome: 'review',
      recordsPresence: false,
      correctionPreserved: true,
      risk: true,
    });
  });

  it('possessing the code without being the authenticated learner is not attendance', () => {
    const v = qrResponseAdmissible(
      ch,
      { ...base, authenticatedPrincipalId: 'l1' },
      ctx,
    );
    expect(v.outcome).toBe('rejected');
  });
});
