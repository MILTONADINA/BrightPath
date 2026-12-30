import { randomUUID } from 'node:crypto';
import { transitionHarness } from './principal-capabilities.issue.spec-helper';
import {
  MemoryGrantStore,
  TEACHER,
  actor,
  adminGrant,
  grant,
  liveFor,
} from './principal-capabilities.spec-helper';
import { PRINCIPAL_DISABLED_OPERATIONS } from '../common/capabilities/principal-capabilities.capabilities';

/** US-30.4: narrow one live grant at a defined boundary, keeping history (disabled in V1 per O-30-1). */
describe('US-30.4 narrowing one live grant', () => {
  it('is a disabled operation until the owner enables it', () => {
    expect(PRINCIPAL_DISABLED_OPERATIONS.has('access.grant.narrow')).toBe(true);
  });

  it('narrows within the actor ceiling and keeps the prior version', async () => {
    const target = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read', 'access.exit.fence'],
    });
    const store = new MemoryGrantStore([adminGrant(), target]);
    const next = await transitionHarness(store).narrow(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      operations: ['access.grant.read'],
    });
    expect(next.parent_grant_id).toBe(target.id);
    expect(target.status).toBe('SUPERSEDED');
    expect(
      liveFor(store, TEACHER, new Date()).map((g) => g.operations),
    ).toEqual([['access.grant.read']]);
  });

  it('a stale version is a typed conflict', async () => {
    const target = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read', 'access.exit.fence'],
    });
    const store = new MemoryGrantStore([adminGrant(), target]);
    await expect(
      transitionHarness(store).narrow(actor(), target.id, {
        intent_id: randomUUID(),
        expected_version: 7,
        operations: ['access.grant.read'],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.VERSION_CONFLICT' });
  });
});
