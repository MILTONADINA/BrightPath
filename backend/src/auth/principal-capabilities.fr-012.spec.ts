import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  MemoryGrantStore,
  TEACHER,
  adminGrant,
  liveFor,
  pinClockToNow,
} from './principal-capabilities.spec-helper';
import { UnconfiguredGrantNotifier } from './principal-grant-delivery.helper';

/** FR-012: grant state and notification delivery are separate facts. */
describe('FR-012 notification delivery is separate from the grant', () => {
  pinClockToNow();
  it('a provider failure keeps the grant active and records a failed delivery', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue, prisma } = issueHarness(
      store,
      jest.fn().mockRejectedValue(new Error('PROVIDER_TIMEOUT')),
    );
    const result = await issue();
    expect(liveFor(store, TEACHER)).toHaveLength(1);
    expect(result.delivery).toEqual(
      expect.objectContaining({
        state: 'FAILED',
        failure_code: 'PROVIDER_TIMEOUT',
      }),
    );
    expect(prisma.rows).toEqual([
      expect.objectContaining({ grant_id: result.grant.id, state: 'FAILED' }),
    ]);
  });

  it('a sent notification is only a delivery fact: the grant carries no acceptance', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const result = await issueHarness(store).issue();
    expect(result.delivery?.state).toBe('SENT');
    expect(result.grant).not.toHaveProperty('accepted');
    expect(result.grant).not.toHaveProperty('accepted_at');
  });

  it('the default adapter has no provider and reports a typed failure', async () => {
    await expect(
      new UnconfiguredGrantNotifier().notifyGrantIssued(),
    ).rejects.toThrow('NOTIFIER_NOT_CONFIGURED');
  });

  it('a replayed intent sends no second notification', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const notify = jest.fn().mockResolvedValue(undefined);
    const { issue } = issueHarness(store, notify);
    const first = await issue();
    await issue({ intent_id: first.grant.intent_id });
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
