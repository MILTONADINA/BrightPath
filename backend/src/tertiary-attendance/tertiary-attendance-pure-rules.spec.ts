import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  captureTimeOrReject,
  rejectCapture,
} from './tertiary-attendance-capture-flow.helper';
import {
  nfcSignalAdmissible,
  type NfcBatch,
} from './tertiary-attendance-nfc.helper';
import { qrResponseAdmissible } from './tertiary-attendance-qr.helper';
import {
  evaluateRecord,
  type AggregateState,
} from './tertiary-attendance-signal-decision.helper';
import {
  adverseDecisionRetainsRights,
  attendanceUnit,
} from './tertiary-attendance-unit-policy.helper';

const agg: AggregateState = {
  sessionId: 's-1',
  rosterVersion: 1,
  policyVersion: 1,
  baseVersion: 1,
  decisions: {},
  committedIntentIds: [],
};
const sub = {
  sessionId: 's-1',
  intentId: 'i-1',
  rosterVersion: 1,
  policyVersion: 1,
  baseVersion: 1,
  learnerId: 'l-1',
  state: 'present' as const,
  clientCapturedAtIso: '2026-01-01T00:00:00Z',
};

describe('tertiary attendance pure rules', () => {
  it('a record for another session or with an unknown state is rejected without moving the aggregate', () => {
    const wrongSession = evaluateRecord(agg, ['l-1'], {
      ...sub,
      sessionId: 's-2',
    });
    expect(wrongSession).toMatchObject({
      accepted: false,
      reason: 'session_mismatch',
      next: agg,
    });
    const unknown = evaluateRecord(agg, ['l-1'], {
      ...sub,
      state: 'teleported' as never,
    });
    expect(unknown).toMatchObject({
      accepted: false,
      code: ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      reason: 'state_unknown',
    });
  });

  it('a policy rule with an unapproved unit stays pending review', () => {
    const policy = {
      policyId: 'p',
      version: 1,
      approved: true,
      rules: {
        k: { unit: 'fortnight' as never, sessionKinds: [], threshold: 0.75 },
      },
    };
    const reg = {
      learnerId: 'l-1',
      unitKey: 'k',
      registeredKinds: [],
      exemptItemIds: [],
      accommodatedItemIds: [],
    };
    expect(attendanceUnit(policy, reg, [])).toEqual({
      status: 'pending_review',
      code: ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
      reason: 'unit_not_approved',
    });
  });

  it('a non-adverse decision needs no rights; an adverse one needs authority, notice and appeal', () => {
    expect(
      adverseDecisionRetainsRights({
        adverse: false,
        authorisedBy: null,
        noticeIssued: false,
        appealAvailable: false,
      }),
    ).toBe(true);
    expect(
      adverseDecisionRetainsRights({
        adverse: true,
        authorisedBy: 'r',
        noticeIssued: true,
        appealAvailable: false,
      }),
    ).toBe(false);
  });

  it('NFC quarantines in-batch repeats, other-session taps and shared cards, never committing a mark', () => {
    const reader = {
      readerId: 'r',
      tenantId: 't',
      schoolId: 'o',
      registered: true,
      attested: true,
      revoked: false,
      lastSequence: 0,
    };
    const sig = (sequence: number, cardUid: string, sessionId = 's-1') => ({
      sequence,
      cardUid,
      claimedPrincipalId: cardUid === 'C2' ? 'p-2' : 'p-1',
      sessionId,
      challengeId: `ch-${sequence}`,
    });
    const batch: NfcBatch = {
      readerId: 'r',
      tenantId: 't',
      schoolId: 'o',
      sessionId: 's-1',
      tamperEvident: false,
      signals: [sig(1, 'C1'), sig(1, 'C1'), sig(2, 'C1', 's-9'), sig(3, 'C2')],
    };
    const ctx = {
      cards: {
        C1: {
          cardUid: 'C1',
          principalId: 'p-1',
          revoked: false,
          shared: false,
        },
        C2: { cardUid: 'C2', principalId: 'p-2', revoked: false, shared: true },
      },
      enrolledPrincipalIds: ['p-1', 'p-2'],
      usedChallengeIds: [],
    };
    const out = nfcSignalAdmissible(batch, reader, ctx);
    const reasons = out.signals.map((s) => s.reason);
    expect(reasons).toEqual(
      expect.arrayContaining([
        'sequence_repeated',
        'session_mismatch',
        'card_shared',
      ]),
    );
    expect(out.signals.every((s) => s.commitsMark === false)).toBe(true);
  });

  it('a QR response to no known challenge is rejected', () => {
    const resp = {
      challengeId: 'c',
      tenantId: 't',
      schoolId: 'o',
      sessionId: 's',
      offeringId: 'f',
      learnerId: 'l',
      authenticatedPrincipalId: 'l',
      responseNonce: 'n',
      receivedAtIso: '2026-01-01T00:00:00Z',
    };
    const ctx = {
      enrolledLearnerIds: ['l'],
      usedNonces: [],
      answeredLearnerIds: [],
      correctedLearnerIds: [],
      riskFlag: false,
    };
    expect(qrResponseAdmissible(null, resp, ctx)).toMatchObject({
      outcome: 'rejected',
      reason: 'challenge_unknown',
    });
  });

  it('an unregistered refusal code becomes a 409 and an invalid capture time is refused', () => {
    expect(() => rejectCapture('SOMETHING_UNREGISTERED', 'why')).toThrow(
      ConflictException,
    );
    expect(() =>
      captureTimeOrReject({
        capturedAtIso: 'not-a-date',
        receivedAtIso: '2026-01-01T00:00:00Z',
        timezone: 'UTC',
        calendarVersion: 'c',
        source: 'manual',
      }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      }),
    );
  });
});
