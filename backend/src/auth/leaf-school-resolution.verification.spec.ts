/**
 * Independent verification of P2 gap 2
 * (docs/evidence/p2-gap2-admin-leaf-school-verification-20261128.md): the
 * principal shapes the builder's spec did not pin, the tenant predicate of
 * every read in the new grant path, and revocation freshness across
 * requests. Driven through the real snapshot builder over the in-memory
 * grant store; only Prisma is a stand-in.
 */
import { randomUUID } from 'node:crypto';
import {
  buildRequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
} from './request-authorization-snapshot.helper';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  TENANT_A,
  TENANT_B,
} from './role-grants/role-grants.spec-helper';

function world(
  over: {
    tenantId?: string | null;
    labels?: Array<string | null>;
    userStatus?: string;
  } = {},
) {
  const tenantId = over.tenantId === undefined ? TENANT_A : over.tenantId;
  const store = grantStoreFake();
  const reads = requestSnapshotReads({
    tenantId,
    organizationId: null,
    roles: (over.labels ?? []).map((organization_id) => ({
      role: 'admin',
      tenant_id: tenantId,
      organization_id,
    })),
  });
  if (over.userStatus) {
    reads.public_users.findFirst.mockResolvedValue({
      status: over.userStatus,
      deleted_at: null,
      tenant_id: tenantId,
    });
  }
  const prisma = {
    ...reads,
    access_grants: store.access_grants,
    access_grant_revocations: store.access_grant_revocations,
    platform_grant_revocations: store.platform_grant_revocations,
    organizations: store.organizations,
  };
  return { store, prisma };
}

async function snapshotOf(w: ReturnType<typeof world>) {
  return buildRequestAuthorizationSnapshot(w.prisma as never, {
    subjectId: ADMIN,
    sessionId: 'session-1',
  });
}

function whereOf(call: unknown[]): Record<string, unknown> {
  return ((call[0] as { where?: Record<string, unknown> }).where ??
    {}) as Record<string, unknown>;
}

describe('P2 gap 2 verification: principal shapes not pinned by the builder', () => {
  it('a SCHOOL grant whose role is not a school role (platform_operator, a legacy label) names no leaf', async () => {
    for (const role of ['platform_operator', 'admin', 'parent']) {
      const w = world();
      seedGrant(w.store, { role });
      expect((await snapshotOf(w)).leafSchoolId).toBeNull();
    }
  });

  it('a SCHOOL grant row with no organization names no leaf', async () => {
    const w = world();
    seedGrant(w.store, { organization_id: null });
    expect((await snapshotOf(w)).leafSchoolId).toBeNull();
  });

  it('a grant row of the principal tenant that names another tenant’s school names no leaf', async () => {
    const w = world();
    seedGrant(w.store, { tenant_id: TENANT_A, organization_id: SCHOOL_B });
    expect((await snapshotOf(w)).leafSchoolId).toBeNull();
  });

  it('a principal of tenant B never obtains a leaf in tenant A through a tenant A grant row', async () => {
    const w = world({ tenantId: TENANT_B });
    seedGrant(w.store, { tenant_id: TENANT_A, organization_id: SCHOOL_A });
    const snapshot = await snapshotOf(w);
    expect(snapshot.leafSchoolId).toBeNull();
    expect(snapshot.tenantId).toBe(TENANT_B);
    // Control: the same principal's own tenant B grant does name its leaf.
    seedGrant(w.store, { tenant_id: TENANT_B, organization_id: SCHOOL_B });
    expect((await snapshotOf(w)).leafSchoolId).toBe(SCHOOL_B);
  });

  it('every read of the grant leaf path carries the principal tenant predicate', async () => {
    const w = world({ tenantId: TENANT_B });
    const grant = seedGrant(w.store, {
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    w.store.access_grant_revocations.rows.push({
      id: randomUUID(),
      tenant_id: TENANT_A,
      grant_id: grant.id,
      created_at: new Date(),
    });
    // A revocation fact filed under another tenant does not revoke (and is
    // never read for) a tenant B grant: the read is tenant-predicated.
    expect((await snapshotOf(w)).leafSchoolId).toBe(SCHOOL_B);
    // The PLATFORM-scope operator read of the MFA population is tenantless by
    // design (its own revocation table); every SCHOOL read is in scope here.
    const schoolGrantReads = w.store.access_grants.findMany.mock.calls.filter(
      (call) => whereOf(call).scope_kind === 'SCHOOL',
    );
    expect(schoolGrantReads.length).toBeGreaterThanOrEqual(2);
    const calls = [
      ...schoolGrantReads,
      ...w.store.access_grant_revocations.findMany.mock.calls,
      ...w.store.organizations.findMany.mock.calls,
      ...w.store.organizations.findFirst.mock.calls,
    ];
    expect(calls.length).toBeGreaterThanOrEqual(4);
    for (const call of calls) expect(whereOf(call).tenant_id).toBe(TENANT_B);
  });

  it('a tenantless principal with a grant row resolves no leaf and issues no grant-leaf read', async () => {
    const w = world({ tenantId: null });
    seedGrant(w.store, {});
    expect((await snapshotOf(w)).leafSchoolId).toBeNull();
    const roleFilters = w.store.access_grants.findMany.mock.calls.map(
      (call) => whereOf(call).role,
    );
    expect(roleFilters).not.toContainEqual({
      in: expect.arrayContaining(['teacher']),
    });
  });

  it('a label at school A and a grant at school B keeps the label leaf A (unchanged, owner question open)', async () => {
    const w = world({ labels: [SCHOOL_A2] });
    seedGrant(w.store, { organization_id: SCHOOL_A });
    expect((await snapshotOf(w)).leafSchoolId).toBe(SCHOOL_A2);
  });

  it('a platform-revoked principal may carry a leaf but the snapshot is revoked (registry refuses on revoked)', async () => {
    const w = world({ userStatus: 'revoked' });
    seedGrant(w.store, {});
    const snapshot = await snapshotOf(w);
    expect(snapshot.revoked).toBe(true);
    expect(snapshot.capabilities.size).toBe(0);
  });
});

describe('P2 gap 2 verification: revocation freshness', () => {
  it('a revoked grant loses its leaf on the very next request; only the frozen snapshot of the earlier request keeps it', async () => {
    const w = world();
    const grant = seedGrant(w.store, {});
    const first = {};
    const before = await requestAuthorizationSnapshot(
      w.prisma as never,
      first,
      {
        subjectId: ADMIN,
        sessionId: 'session-1',
      },
    );
    expect(before?.leafSchoolId).toBe(SCHOOL_A);
    w.store.access_grant_revocations.rows.push({
      id: randomUUID(),
      tenant_id: TENANT_A,
      grant_id: grant.id,
      created_at: new Date(),
    });
    const next = await requestAuthorizationSnapshot(
      w.prisma as never,
      {},
      {
        subjectId: ADMIN,
        sessionId: 'session-1',
      },
    );
    expect(next?.leafSchoolId).toBeNull();
  });

  it('a grant that expires between two requests loses its leaf on the next request', async () => {
    const w = world();
    const grant = seedGrant(w.store, {});
    expect((await snapshotOf(w)).leafSchoolId).toBe(SCHOOL_A);
    grant.effective_to = new Date(Date.now() - 1000);
    expect((await snapshotOf(w)).leafSchoolId).toBeNull();
  });
});
