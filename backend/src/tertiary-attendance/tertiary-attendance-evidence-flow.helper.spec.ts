jest.mock('../common/capabilities/tertiary-attendance.capabilities', () => {
  const actual = jest.requireActual('../common/capabilities/tertiary-attendance.capabilities');
  return {
    ...actual,
    // Simulates an approved OWNER-GRANT-001 decision: only 'lecturer' holds qr.issue.
    holdsTertiaryAttendanceCapability: (roles: readonly string[], cap: string) =>
      cap === 'tertiary.attendance.qr.issue' && roles.includes('lecturer'),
  };
});

import { ErrorCode } from '../common/errors/error-codes';
import {
  buildQrChallenge,
  DisabledTertiaryAttendanceEvidenceStore,
  PER_READER_THROTTLE,
  qrChallengeId,
  qrChallengeView,
  qrResponseView,
  qrResponseWrite,
} from './tertiary-attendance-evidence-flow.helper';

const SCOPE = { tenantId: 't-1', organizationId: 'org-1' };
const OTHER_SCOPE = { tenantId: 't-2', organizationId: 'org-1' };
const lecturer = { actorId: 'lec-1', tenantId: 't-1', roles: ['lecturer'], roleScope: {} as never };
const ctx = { offeringId: 'off-1', issuerAssigned: true, sessionActive: true, challengeTtlSeconds: 30 };

describe('tertiary attendance evidence flow helper', () => {
  it('derives a stable UUID-shaped challenge id bound to tenant, school, session, issuer and intent', () => {
    const a = qrChallengeId(SCOPE, 's-1', 'lec-1', 'i-1');
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(qrChallengeId(SCOPE, 's-1', 'lec-1', 'i-1')).toBe(a);
    expect(qrChallengeId(OTHER_SCOPE, 's-1', 'lec-1', 'i-1')).not.toBe(a);
    expect(qrChallengeId(SCOPE, 's-1', 'lec-1', 'i-2')).not.toBe(a);
  });

  it('issues a challenge for an assigned, granted issuer on an active session with the profile lifetime', () => {
    const c = buildQrChallenge(SCOPE, 's-1', lecturer, ctx, 'i-1', Date.parse('2026-01-01T00:00:00.000Z'));
    expect(c).toEqual({
      challengeId: qrChallengeId(SCOPE, 's-1', 'lec-1', 'i-1'),
      tenantId: 't-1', schoolId: 'org-1', sessionId: 's-1', offeringId: 'off-1',
      issuerId: 'lec-1', issuerAuthorised: true, expiresAtIso: '2026-01-01T00:00:30.000Z',
    });
    expect(qrChallengeView(c)).toEqual({
      challenge_id: c.challengeId, session_id: 's-1', offering_id: 'off-1', expires_at: '2026-01-01T00:00:30.000Z',
    });
  });

  it('refuses an inactive session, an unassigned issuer, an ungranted role and a non-positive lifetime', () => {
    expect(() => buildQrChallenge(SCOPE, 's-1', lecturer, { ...ctx, sessionActive: false }, 'i', 0))
      .toThrow(expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED }));
    expect(() => buildQrChallenge(SCOPE, 's-1', lecturer, { ...ctx, issuerAssigned: false }, 'i', 0))
      .toThrow(expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED }));
    expect(() => buildQrChallenge(SCOPE, 's-1', { ...lecturer, roles: ['student'] }, ctx, 'i', 0))
      .toThrow(expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED }));
    expect(() => buildQrChallenge(SCOPE, 's-1', lecturer, { ...ctx, challengeTtlSeconds: 0 }, 'i', 0))
      .toThrow(expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED }));
  });

  it('maps review and rejected verdicts to views that never record presence', () => {
    const stored = { signalId: 'sig-1', receivedAtIso: '2026-01-01T00:00:00.000Z' };
    expect(qrResponseView(stored, { outcome: 'review', code: null, recordsPresence: false, correctionPreserved: true, risk: true }))
      .toEqual({ signal_id: 'sig-1', records_presence: false, received_at: stored.receivedAtIso, outcome: 'review', code: null, reason: null, correction_preserved: true, risk_flag: true });
    expect(qrResponseView(stored, { outcome: 'rejected', code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED, recordsPresence: false, reason: 'replay' }))
      .toEqual({ signal_id: 'sig-1', records_presence: false, received_at: stored.receivedAtIso, outcome: 'rejected', code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED, reason: 'replay', correction_preserved: null, risk_flag: null });
  });

  it('builds response writes carrying risk and rejection reasons', () => {
    const dto = { intent_id: 'i-1', challenge_id: 'c-1', response_nonce: 'n-1', claimed_captured_at: '2026-01-01T00:00:00.000Z' };
    const review = qrResponseWrite(dto, 'stu-1', 'key-1', { outcome: 'review', code: null, recordsPresence: false, correctionPreserved: false, risk: false });
    expect(review).toMatchObject({ outcome: 'accepted_as_evidence', reason: null, riskFlags: [], learnerId: 'stu-1' });
    const rejected = qrResponseWrite(dto, 'stu-1', 'key-1', { outcome: 'rejected', code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED, recordsPresence: false, reason: 'expired' });
    expect(rejected).toMatchObject({ outcome: 'rejected', reason: 'expired', riskFlags: ['expired'] });
  });

  it('keys NFC throttling per reader so two readers do not share a bucket', () => {
    const ctxFor = (reader: unknown) => ({
      switchToHttp: () => ({ getRequest: () => ({ body: { reader_id: reader } }) }),
      getClass: () => ({ name: 'C' }), getHandler: () => ({ name: 'h' }),
    }) as never;
    const gen = PER_READER_THROTTLE.medium.generateKey;
    expect(gen(ctxFor('r-1'), 'p', 'medium')).not.toBe(gen(ctxFor('r-2'), 'p', 'medium'));
    expect(gen(ctxFor(42), 'p', 'medium')).toBe(gen(ctxFor(undefined), 'p', 'medium'));
  });

  it('the disabled evidence store refuses every operation', async () => {
    const store = new DisabledTertiaryAttendanceEvidenceStore();
    const calls = [
      store.qrIssueContext(), store.appendQrResponse(), store.appendNfcReconciliation(),
      store.nfcCard(), store.revokeNfcCard(),
    ];
    for (const call of calls) {
      await expect(call).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
    }
  });
});
