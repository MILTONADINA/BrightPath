import { randomUUID } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import {
  SNAPSHOT_USER_SELECT,
  snapshotRevokedFromRow,
  snapshotUserFromRow,
} from '../../auth-ceremonies/authorization-snapshot.service';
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

/**
 * INV-AUTHZ-172: a tenant-less principal that receives a PLATFORM grant holds a
 * tenant-less, live public.users mirror written in the grant's transaction.
 *
 * Found by the uncounted hosted-runbook trial on b484ebfad9: the bootstrapped
 * first operator had no mirror, so the request snapshot read it as inactive and
 * revoked and the control-plane prerequisite admission refused its section-11
 * step-up (PREREQUISITE_REFUSED). A diagnostic mirror row alone turned that
 * into ADMITTED. These tests read liveness through the exact mapping the request
 * snapshot builder uses (SNAPSHOT_USER_SELECT, snapshotUserFromRow,
 * snapshotRevokedFromRow) after the real bootstrap and issuance code ran.
 */
const FIRST = '3b000000-0000-4000-8000-00000000003b';
const OTHER = '3c000000-0000-4000-8000-00000000003c';

function withFirst(db: GrantStoreFake, over: Record<string, unknown> = {}) {
  db.profiles.rows.push({
    id: FIRST,
    tenant_id: null,
    status: 'active',
    email: ' First.Operator@Example.test ',
    ...over,
  });
}

/** What buildRequestAuthorizationSnapshot reads for user liveness and revocation. */
async function snapshotUser(db: GrantStoreFake, id: string) {
  const row = await grantPrisma(db).public_users.findFirst({
    where: { id },
    select: SNAPSHOT_USER_SELECT,
  });
  return {
    user: snapshotUserFromRow(row),
    revoked: snapshotRevokedFromRow(row),
  };
}

const bootstrap = (db: GrantStoreFake) =>
  bootstrapFirstPlatformOperator(grantPrisma(db), {
    principalId: FIRST,
    reason: 'first BrightPath operator',
    now: NOW,
  });

const issueTo = (db: GrantStoreFake, principalId: string) =>
  issuePlatformGrant(
    grantPrisma(db),
    { principalId: OPERATOR, impersonated: false, aal2: true },
    { intent_id: randomUUID(), principal_id: principalId, reason: 'recovery' },
    NOW,
  );

function nothingWritten(db: GrantStoreFake, users: number) {
  expect(db.access_grants.rows).toHaveLength(0);
  expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  expect(db.public_users.rows).toHaveLength(users);
}

describe('INV-AUTHZ-172 platform principal users mirror', () => {
  it('without a mirror the request snapshot reads the principal as inactive and revoked (the trial refusal)', async () => {
    const db = grantStoreFake();
    withFirst(db);
    await expect(snapshotUser(db, FIRST)).resolves.toEqual({
      user: null,
      revoked: true,
    });
  });

  it('the first-operator bootstrap writes a tenant-less live mirror that the snapshot reads as active and unrevoked', async () => {
    const db = grantStoreFake();
    withFirst(db);
    await expect(bootstrap(db)).resolves.toMatchObject({
      ok: true,
      principalId: FIRST,
    });
    expect(db.public_users.rows).toEqual([
      expect.objectContaining({
        id: FIRST,
        tenant_id: null,
        status: 'active',
        deleted_at: null,
        email: 'first.operator@example.test',
        first_name: '',
        last_name: '',
      }),
    ]);
    await expect(snapshotUser(db, FIRST)).resolves.toEqual({
      user: { active: true, tenantId: null },
      revoked: false,
    });
  });

  it('reuses an existing tenant-less live mirror untouched', async () => {
    const db = grantStoreFake();
    withFirst(db);
    const existing = {
      id: FIRST,
      tenant_id: null,
      status: 'active',
      deleted_at: null,
      email: 'kept@example.test',
      first_name: 'Kept',
      last_name: 'Name',
    };
    db.public_users.rows.push({ ...existing });
    await expect(bootstrap(db)).resolves.toMatchObject({ ok: true });
    expect(db.public_users.rows).toEqual([existing]);
  });

  it.each([
    ['a tenant-bound mirror', { tenant_id: TENANT_A }, 'INVALID_PRINCIPAL'],
    ['a suspended mirror', { status: 'suspended' }, 'PRINCIPAL_INACTIVE'],
    ['a deleted mirror', { deleted_at: NOW }, 'PRINCIPAL_INACTIVE'],
  ])('refuses %s and writes nothing', async (_label, over, reason) => {
    const db = grantStoreFake();
    withFirst(db);
    db.public_users.rows.push({
      id: FIRST,
      tenant_id: null,
      status: 'active',
      deleted_at: null,
      email: 'first.operator@example.test',
      ...over,
    });
    await expect(bootstrap(db)).resolves.toEqual({ ok: false, reason });
    nothingWritten(db, 1);
  });

  it('refuses a profile without an e-mail and writes nothing (nothing is fabricated)', async () => {
    const db = grantStoreFake();
    withFirst(db, { email: '   ' });
    await expect(bootstrap(db)).resolves.toEqual({
      ok: false,
      reason: 'INVALID_PRINCIPAL',
    });
    nothingWritten(db, 0);
  });

  it('refuses an e-mail already held by another identity and writes nothing (never merges)', async () => {
    const db = grantStoreFake();
    withFirst(db);
    db.public_users.rows.push({
      id: OTHER,
      tenant_id: TENANT_A,
      status: 'active',
      deleted_at: null,
      email: 'first.operator@example.test',
    });
    await expect(bootstrap(db)).resolves.toEqual({
      ok: false,
      reason: 'INVALID_PRINCIPAL',
    });
    nothingWritten(db, 1);
  });

  it('a tenant-less grantee of the API issuance receives the mirror; a held e-mail refuses with nothing written', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    withFirst(db);
    await expect(issueTo(db, FIRST)).resolves.toMatchObject({
      principal_id: FIRST,
    });
    await expect(snapshotUser(db, FIRST)).resolves.toEqual({
      user: { active: true, tenantId: null },
      revoked: false,
    });

    const held = grantStoreFake();
    seedOperator(held);
    held.profiles.rows.push({
      id: OTHER,
      tenant_id: null,
      status: 'active',
      email: 'first.operator@example.test',
    });
    held.public_users.rows.push({
      id: FIRST,
      tenant_id: null,
      status: 'active',
      deleted_at: null,
      email: 'first.operator@example.test',
    });
    const grantsBefore = held.access_grants.rows.length;
    await expect(issueTo(held, OTHER)).rejects.toBeInstanceOf(DomainException);
    expect(held.access_grants.rows).toHaveLength(grantsBefore);
    expect(held.control_plane_audit_facts.rows).toHaveLength(0);
    expect(held.public_users.rows).toHaveLength(1);
  });

  it('INV-AUTHZ-174: a tenant-bound grantee is refused before any row: no grant, mirror or audit fact', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    db.profiles.rows.push({
      id: OTHER,
      tenant_id: TENANT_A,
      status: 'active',
      email: 'tenant.user@example.test',
    });
    const grantsBefore = db.access_grants.rows.length;
    await expect(issueTo(db, OTHER)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
    expect(db.access_grants.rows).toHaveLength(grantsBefore);
    expect(db.public_users.rows).toHaveLength(0);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });
});
