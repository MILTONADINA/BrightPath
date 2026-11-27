import { policyConfiguresSession } from './attendance-configured-session.helper';

describe('policyConfiguresSession', () => {
  it('is false when the configuration is not an object of sessions', () => {
    expect(policyConfiguresSession(null, 'morning')).toBe(false);
    expect(policyConfiguresSession(['morning'], 'morning')).toBe(false);
    expect(policyConfiguresSession({ sessions: 'morning' }, 'morning')).toBe(
      false,
    );
  });
});
