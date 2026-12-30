import {
  LeaseRow,
  completionPredicate,
  completionWon,
  decideClaim,
  reclaimAction,
} from './job-lease.policy';

const now = new Date('2026-11-10T12:00:00Z');
const row: LeaseRow = {
  id: 'j1',
  generation: 3,
  claimedBy: 'w-a',
  leaseExpiresAt: new Date('2026-11-10T12:05:00Z'),
  status: 'CLAIMED',
};

describe('FR-004 lease generation and compare-and-set', () => {
  it('does not claim a live lease', () => {
    expect(decideClaim(row, now)).toEqual({
      claim: false,
      reason: 'LEASE_HELD',
    });
  });

  it('claims only the expired generation and bumps it', () => {
    const expired = {
      ...row,
      leaseExpiresAt: new Date('2026-11-10T11:59:00Z'),
    };
    expect(decideClaim(expired, now)).toEqual({
      claim: true,
      nextGeneration: 4,
    });
  });

  it('never claims a terminal row', () => {
    expect(decideClaim({ ...row, status: 'COMPLETED' }, now)).toEqual({
      claim: false,
      reason: 'TERMINAL',
    });
  });

  it('a stale worker completion loses compare-and-set', () => {
    expect(completionPredicate('j1', 3, 'w-a')).toEqual({
      id: 'j1',
      generation: 3,
      claimed_by: 'w-a',
      status: 'CLAIMED',
    });
    expect(completionWon(0)).toBe(false);
    expect(completionWon(1)).toBe(true);
  });

  it('a reclaim reconciles a recorded effect and never re-issues it', () => {
    expect(reclaimAction(true, true)).toBe('RECONCILE_EXISTING');
    expect(reclaimAction(false, true)).toBe('RECONCILE_EXISTING');
  });

  it('a reclaim under revoked authority issues no new effect', () => {
    expect(reclaimAction(false, false)).toBe('STOP_NO_NEW_EFFECT');
    expect(reclaimAction(true, false)).toBe('ISSUE_EFFECT');
  });
});
