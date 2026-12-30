import {
  NoApiReplayHeadroom,
  NoSignedReleaseProfile,
  UnconfiguredApiReplayProvider,
} from './api-replay-effect.ports';

describe('api-replay fail-closed default ports', () => {
  it('the unconfigured provider refuses to initiate and reports UNKNOWN status', async () => {
    const provider = new UnconfiguredApiReplayProvider();
    await expect(provider.initiate()).rejects.toThrow(
      'No external-effect provider is configured',
    );
    await expect(provider.status()).resolves.toBe('UNKNOWN');
  });

  it('no headroom is ever reserved', async () => {
    await expect(new NoApiReplayHeadroom().reserve()).resolves.toBeNull();
  });

  it('no operation is enabled without a signed release profile', async () => {
    await expect(
      new NoSignedReleaseProfile().isOperationEnabled(),
    ).resolves.toBe(false);
  });
});
