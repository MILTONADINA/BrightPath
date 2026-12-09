import { bootstrapFirstPlatformOperator } from './platform-operator-bootstrap.helper';
import {
  ADMIN_2,
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  STAFF,
  type GrantStoreFake,
} from './role-grants.spec-helper';

/**
 * INV-VERIFY-013 (BP-GRANT-BOOTSTRAP-002): the bootstrap opens only when NO
 * live platform operator exists. liveOperatorGrants reads at most 200 PLATFORM
 * operator rows ordered by id and filters revocations and profile liveness
 * AFTER the cap, so 200 revoked (or dead-profile) rows hide the live operator
 * that follows them. A read that hit its cap cannot prove "no operator
 * exists": the bootstrap stays closed and writes nothing.
 */
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function revokedOperators(db: GrantStoreFake, count: number): void {
  for (let n = 1; n <= count; n += 1) {
    const old = seedOperator(db, { id: id(n), principal_id: OPERATOR });
    db.platform_grant_revocations.rows.push({
      id: id(10_000 + n),
      grant_id: old.id,
      revoked_by: ADMIN_2,
      revoked_at: NOW,
    });
  }
}

const bootstrap = (db: GrantStoreFake) =>
  bootstrapFirstPlatformOperator(db as never, {
    principalId: STAFF,
    reason: 'first BrightPath operator',
    now: NOW,
  });

describe('INV-VERIFY-013: a capped operator read never re-opens the bootstrap', () => {
  it('BP-GRANT-BOOTSTRAP-002: 200 revoked operator grant rows, then one live operator, keep the bootstrap closed because that operator is found', async () => {
    const db = grantStoreFake();
    revokedOperators(db, 200);
    seedOperator(db, { id: id(201), principal_id: ADMIN_2 });
    const before = db.access_grants.rows.length;
    const out = await bootstrap(db);
    expect(out).toEqual({ ok: false, reason: 'LIVE_OPERATOR_EXISTS' });
    expect(db.access_grants.rows).toHaveLength(before);
    expect(db.access_grants.rows.some((g) => g.principal_id === STAFF)).toBe(
      false,
    );
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('BP-GRANT-BOOTSTRAP-002: 200 operator rows of a disabled profile, then one live operator, keep the bootstrap closed because that operator is found', async () => {
    const db = grantStoreFake();
    db.profiles.rows.push({
      id: OPERATOR,
      tenant_id: null,
      status: 'disabled',
    });
    for (let n = 1; n <= 200; n += 1) {
      seedOperator(db, { id: id(n), principal_id: OPERATOR });
    }
    seedOperator(db, { id: id(201), principal_id: ADMIN_2 });
    const out = await bootstrap(db);
    expect(out).toEqual({ ok: false, reason: 'LIVE_OPERATOR_EXISTS' });
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('BP-GRANT-BOOTSTRAP-002: dead operator rows beyond the page budget leave the read incomplete and the bootstrap closed', async () => {
    const db = grantStoreFake();
    revokedOperators(db, 1001);
    seedOperator(db, { id: id(1002), principal_id: ADMIN_2 });
    const before = db.access_grants.rows.length;
    const out = await bootstrap(db);
    expect(out).toEqual({ ok: false, reason: 'OPERATOR_READ_INCOMPLETE' });
    expect(db.access_grants.rows).toHaveLength(before);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('INV-AUTHZ-090: a complete read of only revoked operator rows never reopens the bootstrap', async () => {
    const db = grantStoreFake();
    revokedOperators(db, 3);
    const out = await bootstrap(db);
    expect(out).toEqual({ ok: false, reason: 'BOOTSTRAP_ALREADY_USED' });
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('INV-AUTHZ-090: the hosted bootstrap audit alone closes the local ceremony', async () => {
    const db = grantStoreFake();
    db.control_plane_audit_facts.rows.push({
      action: 'access.platform_grant.bootstrapped',
    });
    expect(await bootstrap(db)).toEqual({
      ok: false,
      reason: 'BOOTSTRAP_ALREADY_USED',
    });
    expect(db.access_grants.rows).toHaveLength(0);
    expect(db.control_plane_audit_facts.rows).toHaveLength(1);
  });
});
