import { UnavailableCeremonyNotifier, UnavailableIdentityProvider } from './identity-provider.adapter';

describe('Unavailable provider defaults (fail-degraded, never open)', () => {
  it('answers unavailable for every provider call', async () => {
    const p = new UnavailableIdentityProvider();
    const all = await Promise.all([
      p.setPassword(),
      p.revokeAllSessions(),
      p.listFactors(),
      p.enrolTotp(),
      p.verifyTotp(),
      p.removeFactor(),
      p.verifyIdentityProof(),
    ]);
    expect(all).toEqual(Array(7).fill({ kind: 'unavailable' }));
  });

  it('notifier reports a failed send', async () => {
    await expect(new UnavailableCeremonyNotifier().send()).resolves.toBe(false);
  });
});
