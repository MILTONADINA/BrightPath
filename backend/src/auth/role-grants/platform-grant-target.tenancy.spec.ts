// INV-TENANCY-001 / INV-AUTHZ-174: the platform grant's target read carries
// `tenant_id: null` itself, so a tenant-bound school account is never read as
// a grantee. The users-mirror step that ALSO refuses such an account is
// neutralised here so this spec proves the read's own predicate.
import { randomUUID } from 'node:crypto';
import { issuePlatformGrant } from './platform-grant-issue.helper';
import {
  grantPrisma,
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  TENANT_A,
} from './role-grants.spec-helper';

jest.mock('./platform-principal-mirror.helper', () => ({
  ensurePlatformPrincipalMirror: jest.fn(() => Promise.resolve(null)),
}));

const TARGET = '3d000000-0000-4000-8000-00000000003d';

function issue(targetTenant: string | null) {
  const db = grantStoreFake();
  seedOperator(db);
  db.profiles.rows.push({
    id: TARGET,
    tenant_id: targetTenant,
    status: 'active',
    email: 'target@example.test',
  });
  const before = db.access_grants.rows.length;
  const result = issuePlatformGrant(
    grantPrisma(db),
    { principalId: OPERATOR, impersonated: false, aal2: true },
    { intent_id: randomUUID(), principal_id: TARGET, reason: 'recovery' },
    NOW,
  );
  return { db, before, result };
}

describe('issuePlatformGrant target read (INV-TENANCY-001, INV-AUTHZ-174)', () => {
  it('grants to a tenant-less live profile', async () => {
    const { db, before, result } = issue(null);
    await expect(result).resolves.toBeDefined();
    expect(db.access_grants.rows.length).toBe(before + 1);
  });

  it('never reads a tenant-bound account as a grantee: refused, nothing written', async () => {
    const { db, before, result } = issue(TENANT_A);
    await expect(result).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
    expect(db.access_grants.rows).toHaveLength(before);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });
});
