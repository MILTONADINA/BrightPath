import { issuePlatformGrant } from './platform-grant-issue.helper';
import { bootstrapFirstPlatformOperator } from './platform-operator-bootstrap.helper';
import {
  grantPrisma,
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  TENANT_A,
  type GrantStoreFake,
} from './role-grants.spec-helper';

const TARGET = '3b000000-0000-4000-8000-00000000003b';
const INTENT = '3c000000-0000-4000-8000-00000000003c';

function target(db: GrantStoreFake) {
  const row = {
    id: TARGET,
    tenant_id: null as string | null,
    status: 'active',
    archived_at: null,
    email: 'patrol.operator@example.test',
  };
  db.profiles.rows.push(row);
  return row;
}

/**
 * Deterministic READ COMMITTED seam, not a database concurrency proof: return
 * the genuine projected initial check, then commit a first tenant binding in
 * the predicate-aware store before the mirror's tenant-less profile re-read.
 * No authorization verdict, grant creation or mirror result is mocked.
 */
function bindAfterInitialCheck(db: GrantStoreFake) {
  const row = target(db);
  const read = db.profiles.findUnique.getMockImplementation();
  if (!read) throw new Error('grant-store profile reader missing');
  db.profiles.findUnique.mockImplementation(async (args) => {
    const result = await read(args);
    // The eligibility read (issuance and bootstrap) selects `status`; the
    // mirror's tenant-less re-read selects only `email`.
    if (args.where?.id === TARGET && args.select?.status === true) {
      row.tenant_id = TENANT_A;
    }
    return result;
  });
  return row;
}

function issue(db: GrantStoreFake) {
  return issuePlatformGrant(
    grantPrisma(db),
    { principalId: OPERATOR, impersonated: false, aal2: true },
    { intent_id: INTENT, principal_id: TARGET, reason: 'patrol recovery' },
    NOW,
  );
}

function bootstrap(db: GrantStoreFake) {
  return bootstrapFirstPlatformOperator(grantPrisma(db), {
    principalId: TARGET,
    intentId: INTENT,
    reason: 'patrol first operator',
    now: NOW,
  });
}

function effects(db: GrantStoreFake, baseline: number) {
  return {
    grants: db.access_grants.rows.length - baseline,
    mirrors: db.public_users.rows.length,
    audits: db.control_plane_audit_facts.rows.length,
  };
}

describe('B78 patrol: tenant binding between PLATFORM eligibility and mirror read (SEC-124)', () => {
  it('issuance refuses the interleaved first binding without a grant, mirror or audit', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    const row = bindAfterInitialCheck(db);
    const baseline = db.access_grants.rows.length;
    const outcome = await issue(db).then(
      () => 'GRANTED',
      () => 'REFUSED',
    );
    expect(row.tenant_id).toBe(TENANT_A);
    expect(db.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: TARGET, tenant_id: null },
      select: { email: true },
    });
    expect({ outcome, ...effects(db, baseline) }).toEqual({
      outcome: 'REFUSED',
      grants: 0,
      mirrors: 0,
      audits: 0,
    });
  });

  it('bootstrap refuses the interleaved first binding without operator or release-owner effects', async () => {
    const db = grantStoreFake();
    const row = bindAfterInitialCheck(db);
    const result = await bootstrap(db);
    expect(row.tenant_id).toBe(TENANT_A);
    expect(db.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: TARGET, tenant_id: null },
      select: { email: true },
    });
    expect({ ok: result.ok, ...effects(db, 0) }).toEqual({
      ok: false,
      grants: 0,
      mirrors: 0,
      audits: 0,
    });
  });

  it('control: a stable tenant-less issuance receives its mirror', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    target(db);
    await expect(issue(db)).resolves.toMatchObject({ principal_id: TARGET });
    expect(db.public_users.rows).toEqual([
      expect.objectContaining({ id: TARGET, tenant_id: null }),
    ]);
  });

  it('control: a stable tenant-less bootstrap receives both grants and its mirror', async () => {
    const db = grantStoreFake();
    target(db);
    await expect(bootstrap(db)).resolves.toMatchObject({ ok: true });
    expect(effects(db, 0)).toEqual({ grants: 2, mirrors: 1, audits: 2 });
  });
});
