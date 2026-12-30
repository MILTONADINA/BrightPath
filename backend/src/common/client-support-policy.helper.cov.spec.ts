import { loadClientSupportPolicy } from './client-support-policy.helper';

describe('client support policy default reader', () => {
  it('stays unverified when the configured file cannot be read', () => {
    const loaded = loadClientSupportPolicy({
      CLIENT_SUPPORT_POLICY_PATH: 'missing-policy.json',
    });
    expect(loaded).toEqual({
      state: 'unverified',
      reason: 'unreadable',
      candidate: null,
    });
  });
});
