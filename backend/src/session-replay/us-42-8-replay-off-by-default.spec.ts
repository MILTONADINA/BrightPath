import {
  DEFAULT_REPLAY_POLICY,
  decideReplayCapture,
} from './session-replay.policy';

describe('US-42.8 replay and screen capture are off by default on portal and native', () => {
  it('seeded sensitive canaries never pass the default policy', () => {
    const canaries = [
      { grade: 'B+' },
      { diagnosis: 'x' },
      { device_fingerprint: 'y' },
      'eyJ.a.b',
    ];
    for (const payload of canaries) {
      for (const variant of ['WEB', 'NATIVE'] as const) {
        expect(
          decideReplayCapture(
            DEFAULT_REPLAY_POLICY,
            { consent: 'GRANTED', providerAvailable: true },
            variant,
            '/status',
            payload,
          ).capture,
        ).toBe(false);
      }
    }
  });
});
