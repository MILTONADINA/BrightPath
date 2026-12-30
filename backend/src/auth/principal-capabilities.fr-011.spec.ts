import { randomUUID } from 'node:crypto';
import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  MemoryGrantStore,
  TEACHER,
  adminGrant,
  liveFor,
  uniqueViolation,
  pinClockToNow,
} from './principal-capabilities.spec-helper';

/** FR-011: racing assignments under one intent leave one provenance-bearing grant or a typed conflict. */
describe('FR-011 idempotent grant creation by intent', () => {
  pinClockToNow();
  it('a retry after a lost acknowledgement returns the same grant and creates no second one', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    const intent = randomUUID();
    const first = await issue({ intent_id: intent });
    const retry = await issue({
      intent_id: intent,
      grantor_authority_stamp: undefined,
    });
    expect(retry.grant.id).toBe(first.grant.id);
    expect(retry.replayed).toBe(true);
    expect(liveFor(store, TEACHER)).toHaveLength(1);
  });

  it('the same intent with a different body is a typed conflict', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    const intent = randomUUID();
    await issue({ intent_id: intent });
    await expect(
      issue({ intent_id: intent, operations: ['access.exit.fence'] }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('losing the database race under the same intent returns the winner', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    const intent = randomUUID();
    const winner = await issue({ intent_id: intent });
    const realFind = store.findGrantByIntent.bind(store);
    jest
      .spyOn(store, 'findGrantByIntent')
      .mockResolvedValueOnce(null)
      .mockImplementation(realFind);
    // The loser's transaction ran concurrently: the winner's uncommitted row
    // is invisible to its reads, so only the unique index (P2002) sees it.
    const realLive = store.findLiveGrants.bind(store);
    const liveSpy = jest
      .spyOn(store, 'findLiveGrants')
      .mockImplementation(async (query) =>
        (await realLive(query)).filter((g) => g.id !== winner.grant.id),
      );
    jest.spyOn(store, 'createGrant').mockRejectedValueOnce(uniqueViolation());
    const loser = await issue({ intent_id: intent });
    liveSpy.mockRestore();
    expect(loser.grant.id).toBe(winner.grant.id);
    expect(liveFor(store, TEACHER)).toHaveLength(1);
  });

  it('losing the race to a different intent is a typed duplicate', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    jest.spyOn(store, 'createGrant').mockRejectedValueOnce(uniqueViolation());
    await expect(issue()).rejects.toMatchObject({
      code: 'ACCESS.GRANT.DUPLICATE',
    });
  });
});
