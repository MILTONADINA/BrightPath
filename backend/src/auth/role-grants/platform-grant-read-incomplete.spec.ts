import { randomUUID } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { issuePlatformGrant } from './platform-grant-issue.helper';
import {
  livePlatformRoleGrantRead,
  livePlatformRoleGrants,
  principalHoldsMfaRequiredRole,
} from './role-grant.resolver';
import {
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  STAFF,
  type GrantStoreFake,
} from './role-grants.spec-helper';

/**
 * INV-TRUTH-004: the single-principal platform read keeps its completeness.
 * One principal with 1,000 revoked platform_operator rows (five full pages of
 * the page budget) whose one live row sorts after them: the read is incomplete
 * with zero rows, which is not "holds no platform grant".
 */
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const CALLER = '3a000000-0000-4000-8000-00000000003a';

function revokedThenLive(principal: string): GrantStoreFake {
  const db = grantStoreFake();
  for (let n = 1; n <= 1000; n += 1) {
    const old = seedOperator(db, { id: id(n), principal_id: principal });
    db.platform_grant_revocations.rows.push({
      id: id(10_000 + n),
      grant_id: old.id,
      revoked_by: CALLER,
      revoked_at: NOW,
    });
  }
  seedOperator(db, { id: id(1001), principal_id: principal });
  return db;
}

const issue = (db: GrantStoreFake) =>
  issuePlatformGrant(
    db as never,
    { principalId: CALLER, impersonated: false, aal2: true },
    { intent_id: randomUUID(), principal_id: OPERATOR, reason: 'recovery' },
    NOW,
  );

describe('INV-TRUTH-004: single-principal platform grant read completeness', () => {
  it('reports rows [] with complete false for 1,000 revoked rows then one live row', async () => {
    const db = revokedThenLive(OPERATOR);
    const read = await livePlatformRoleGrantRead(db as never, {
      principalId: OPERATOR,
      now: NOW,
    });
    expect(read).toEqual({ rows: [], complete: false });
    expect(
      await livePlatformRoleGrants(db as never, {
        principalId: OPERATOR,
        now: NOW,
      }),
    ).toEqual([]);
  });

  it('reports complete true for a short read, with and without a live row', async () => {
    const db = grantStoreFake();
    expect(
      await livePlatformRoleGrantRead(db as never, {
        principalId: OPERATOR,
        now: NOW,
      }),
    ).toEqual({ rows: [], complete: true });
    seedOperator(db);
    const read = await livePlatformRoleGrantRead(db as never, {
      principalId: OPERATOR,
      now: NOW,
    });
    expect(read.complete).toBe(true);
    expect(read.rows).toHaveLength(1);
  });

  it('principalHoldsMfaRequiredRole requires MFA when the platform read is incomplete', async () => {
    const db = revokedThenLive(OPERATOR);
    expect(
      await principalHoldsMfaRequiredRole(db as never, null, OPERATOR, NOW),
    ).toBe(true);
  });

  it('principalHoldsMfaRequiredRole still answers false for a complete read with no grant', async () => {
    const db = grantStoreFake();
    expect(
      await principalHoldsMfaRequiredRole(db as never, null, STAFF, NOW),
    ).toBe(false);
  });

  it('issuing a platform grant to a principal whose read is incomplete is refused and writes nothing', async () => {
    const db = revokedThenLive(OPERATOR);
    seedOperator(db, { id: id(2001), principal_id: CALLER });
    const before = db.access_grants.rows.length;
    let code = 'NO_ERROR';
    try {
      await issue(db);
    } catch (e) {
      if (!(e instanceof DomainException)) throw e;
      code = (e.getResponse() as { code: string }).code;
    }
    expect(code).toBe(ErrorCode.ACCESS_GRANT_DUPLICATE);
    expect(db.access_grants.rows).toHaveLength(before);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('issuing to a principal whose complete read shows no live grant still succeeds', async () => {
    const db = grantStoreFake();
    seedOperator(db, { principal_id: CALLER });
    db.profiles.rows.push({
      id: OPERATOR,
      tenant_id: null,
      status: 'active',
      email: 'operator@example.test',
    });
    const view = await issue(db);
    expect(view.principal_id).toBe(OPERATOR);
    expect(db.control_plane_audit_facts.rows).toHaveLength(1);
    // INV-AUTHZ-172: the tenant-less grantee received its live users mirror.
    expect(db.public_users.rows).toEqual([
      expect.objectContaining({
        id: OPERATOR,
        tenant_id: null,
        status: 'active',
      }),
    ]);
  });
});
