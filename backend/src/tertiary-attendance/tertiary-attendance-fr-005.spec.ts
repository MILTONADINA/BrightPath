import { ErrorCode } from '../common/errors/error-codes';
import {
  SessionTransitionPolicy,
  SessionVersion,
  correctSession,
  sessionTransition,
} from './tertiary-attendance-lifecycle.helper';

const policy: SessionTransitionPolicy = {
  draft: ['published', 'cancelled'],
  published: ['completed', 'cancelled'],
  completed: ['corrected'],
  cancelled: ['corrected'],
};
const v1: SessionVersion = {
  sessionId: 's1',
  version: 1,
  state: 'completed',
  supersedesVersion: null,
  changedBy: 'u0',
  reason: null,
  changedAtIso: '2026-01-01T00:00:00Z',
};

describe('FR-005 session lifecycle', () => {
  it('allows only transitions named by the policy', () => {
    expect(sessionTransition(policy, 'draft', 'published').allowed).toBe(true);
    const bad = sessionTransition(policy, 'draft', 'completed');
    expect(bad).toEqual({
      allowed: false,
      code: ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
    });
  });

  it('denies everything with no approved policy and rejects unknown states', () => {
    expect(sessionTransition(null, 'draft', 'published').allowed).toBe(false);
    expect(sessionTransition(policy, 'draft', 'bogus').allowed).toBe(false);
    expect(sessionTransition(policy, 'published', 'published').allowed).toBe(
      false,
    );
  });

  it('correcting a completed session appends a version and keeps prior versions with provenance', () => {
    const r = correctSession(policy, [v1], {
      actorId: 'u1',
      reason: 'lecturer error',
      toState: 'corrected',
      nowIso: '2026-01-02T00:00:00Z',
    });
    expect(r.verdict.allowed).toBe(true);
    expect(r.history).toHaveLength(2);
    expect(r.history[0]).toEqual(v1);
    expect(r.history[1]).toMatchObject({
      version: 2,
      supersedesVersion: 1,
      changedBy: 'u1',
      reason: 'lecturer error',
    });
  });

  it('refuses a correction without a reason or with an invalid transition and leaves history intact', () => {
    expect(
      correctSession(policy, [v1], {
        actorId: 'u',
        reason: '  ',
        toState: 'corrected',
        nowIso: 'x',
      }).history,
    ).toEqual([v1]);
    const r = correctSession(policy, [v1], {
      actorId: 'u',
      reason: 'r',
      toState: 'draft',
      nowIso: 'x',
    });
    expect(r.verdict.allowed).toBe(false);
    expect(r.history).toEqual([v1]);
    expect(
      correctSession(policy, [], {
        actorId: 'u',
        reason: 'r',
        toState: 'corrected',
        nowIso: 'x',
      }).verdict.allowed,
    ).toBe(false);
  });
});
