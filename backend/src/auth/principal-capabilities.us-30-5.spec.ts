import { randomUUID } from 'node:crypto';
import { transitionHarness } from './principal-capabilities.issue.spec-helper';
import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import {
  MemoryGrantStore,
  SCHOOL_A,
  T1,
  TEACHER,
  actor,
  adminGrant,
  grant,
} from './principal-capabilities.spec-helper';

/** US-30.5: revoke one grant; the next protected boundary denies regardless of token expiry. */
describe('US-30.5 revocation without deleting the principal', () => {
  it('the next boundary after revocation denies even though the token is still valid', async () => {
    const target = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read'],
    });
    const store = new MemoryGrantStore([adminGrant(), target]);
    const q = {
      tenantId: T1,
      principalId: TEACHER,
      organizationId: SCHOOL_A,
      operationId: 'access.grant.read',
      at: new Date(),
      context: { path: 'request' as const, mfaVerified: false },
    };
    expect(decideAuthority(await store.findLiveGrants(q), q).allowed).toBe(
      true,
    );
    await transitionHarness(store).revoke(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
    });
    const later = { ...q, at: new Date() };
    expect(
      decideAuthority(await store.findLiveGrants(later), later).allowed,
    ).toBe(false);
    expect(store.grants.find((g) => g.id === target.id)).toBeDefined();
  });

  it('a future-dated revocation keeps access until its boundary', async () => {
    const target = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read'],
    });
    const store = new MemoryGrantStore([adminGrant(), target]);
    const boundary = new Date(Date.now() + 60 * 60 * 1000);
    await transitionHarness(store).revoke(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      effective_at: boundary.toISOString(),
    });
    expect(target.status).toBe('ACTIVE');
    expect(target.effective_to).toEqual(boundary);
  });
});
