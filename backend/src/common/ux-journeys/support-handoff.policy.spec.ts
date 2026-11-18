import { canReconcile, canTransition } from './support-handoff.policy';

describe('support handoff state machine', () => {
  it('moves only forward along declared edges', () => {
    expect(canTransition('OPEN', 'IN_PROGRESS')).toBe(true);
    expect(canTransition('IN_PROGRESS', 'CLOSED')).toBe(true);
    expect(canTransition('IN_PROGRESS', 'OPEN')).toBe(false);
    expect(canTransition('CLOSED', 'OPEN')).toBe(false);
    expect(canTransition('RECONCILED', 'IN_PROGRESS')).toBe(false);
  });

  it('reconciles exactly once and never after closure', () => {
    expect(canReconcile('OPEN')).toBe(true);
    expect(canReconcile('IN_PROGRESS')).toBe(true);
    expect(canReconcile('RECONCILED')).toBe(false);
    expect(canReconcile('CLOSED')).toBe(false);
  });
});
