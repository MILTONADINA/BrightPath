import {
  UnavailableCeremonyNotifier,
  UnavailableIdentityProvider,
} from './identity-provider.adapter';

describe('default (unavailable) provider bindings', () => {
  it('every provider call answers unavailable, so an unapproved adapter is degraded, never open', async () => {
    const p = new UnavailableIdentityProvider();
    const results = await Promise.all([
      p.setPassword(),
      p.revokeAllSessions(),
      p.listFactors(),
      p.enrolTotp(),
      p.verifyTotp(),
      p.removeFactor(),
      p.verifyIdentityProof(),
    ]);
    expect(results).toHaveLength(7);
    for (const r of results) expect(r).toEqual({ kind: 'unavailable' });
  });

  it('the default notifier reports a failed send', async () => {
    await expect(new UnavailableCeremonyNotifier().send()).resolves.toBe(false);
  });
});
