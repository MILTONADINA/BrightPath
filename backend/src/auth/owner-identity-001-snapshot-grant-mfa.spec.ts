/**
 * OWNER-IDENTITY-001 Option A: the request snapshot itself must look up role
 * grants. A live school-administrator grant puts the principal in the TOTP
 * population; a revoked one does not. Guards the wiring, not just the verdict.
 */
import { randomUUID } from 'crypto';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { buildRequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';
import { decideMfaPolicy } from './mfa-policy.guard';
import {
  ADMIN,
  TENANT_A,
  grantStoreFake,
  seedGrant,
} from './role-grants/role-grants.spec-helper';

async function snapshotFor(revoked: boolean) {
  const store = grantStoreFake();
  const grant = seedGrant(store, {
    principal_id: ADMIN,
    role: 'school_administrator',
  });
  if (revoked) {
    store.access_grant_revocations.rows.push({
      id: randomUUID(),
      grant_id: grant.id,
      tenant_id: TENANT_A,
      created_at: new Date(),
    });
  }
  const prisma = {
    ...requestSnapshotReads({
      tenantId: TENANT_A,
      requireMfa: false,
      roles: [],
    }),
    access_grants: store.access_grants,
    access_grant_revocations: store.access_grant_revocations,
  };
  return buildRequestAuthorizationSnapshot(prisma as never, {
    subjectId: ADMIN,
    sessionId: 'session-1',
  });
}

describe('BP-IDENTITY-MFA-001 snapshot reads role grants for the TOTP population', () => {
  it('a live school-administrator grant (no user_roles label) requires TOTP', async () => {
    const snapshot = await snapshotFor(false);
    expect(snapshot.mfa.grantRequiresMfa).toBe(true);
    expect(decideMfaPolicy(snapshot, undefined, undefined)).toBe('deny');
  });

  it('a revoked school-administrator grant does not', async () => {
    const snapshot = await snapshotFor(true);
    expect(snapshot.mfa.grantRequiresMfa).toBe(false);
  });
});
