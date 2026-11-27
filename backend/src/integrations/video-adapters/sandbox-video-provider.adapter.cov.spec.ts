import { SandboxVideoProviderAdapter } from './sandbox-video-provider.adapter';

describe('sandbox video provider fault paths', () => {
  const request = {
    correlationKey: 'corr-1',
    accountRef: 'acct-1',
    startsAt: new Date('2026-11-10T12:00:00Z'),
    endsAt: new Date('2026-11-10T13:00:00Z'),
  };

  it('returns a scripted error without creating a room', async () => {
    const adapter = new SandboxVideoProviderAdapter();
    adapter.scriptFault('create', 'error');
    await expect(adapter.createRoom(request)).resolves.toEqual({
      kind: 'error',
    });
    expect(adapter.roomCount()).toBe(0);
    expect(adapter.createEffects).toBe(0);
  });

  it('returns a scripted find error or timeout', async () => {
    const adapter = new SandboxVideoProviderAdapter();
    adapter.scriptFault('find', 'error');
    adapter.scriptFault('find', 'timeout_before_create');
    await expect(adapter.findRoom('acct-1', 'corr-1')).resolves.toEqual({
      kind: 'error',
    });
    await expect(adapter.findRoom('acct-1', 'corr-1')).resolves.toEqual({
      kind: 'timeout',
    });
  });

  it('refuses a handoff for an unknown room and times out when scripted', async () => {
    const adapter = new SandboxVideoProviderAdapter();
    await expect(
      adapter.issueParticipantHandoff({
        accountRef: 'acct-1',
        providerSessionRef: 'missing',
        participantKey: 'p1',
        expiresAt: new Date('2026-11-10T13:00:00Z'),
      }),
    ).resolves.toEqual({ kind: 'error' });
    adapter.scriptFault('handoff', 'timeout_before_create');
    await expect(
      adapter.issueParticipantHandoff({
        accountRef: 'acct-1',
        providerSessionRef: 'missing',
        participantKey: 'p1',
        expiresAt: new Date('2026-11-10T13:00:00Z'),
      }),
    ).resolves.toEqual({ kind: 'timeout' });
  });
});
