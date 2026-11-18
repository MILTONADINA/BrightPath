import {
  authenticateCallback,
  constantTimeEqual,
  nextRecordingState,
  sessionStateAfterProviderCall,
} from './graph-lms-video-provider-policy-helper';

describe('video provider uncovered branches', () => {
  it('fails a provider call that returns an error', () => {
    expect(sessionStateAfterProviderCall({ kind: 'error' })).toBe('failed');
  });

  it('refuses a callback with no signature', () => {
    expect(
      authenticateCallback({
        rawBody: Buffer.from('body'),
        signature: '',
        timestampSeconds: 1,
        secrets: { current: 'idem-test-1', previous: null },
        now: new Date('2026-01-01T00:00:00Z'),
        mac: () => 'nope',
      }),
    ).toBe('bad_signature');
  });

  it('refuses to stop a recording that is not recording', () => {
    expect(nextRecordingState('stopped', 'stop')).toBeNull();
  });

  it('rejects equal-time comparison when the lengths differ', () => {
    expect(constantTimeEqual('aa', 'a')).toBe(false);
    expect(constantTimeEqual('aa', 'aa')).toBe(true);
  });
});
