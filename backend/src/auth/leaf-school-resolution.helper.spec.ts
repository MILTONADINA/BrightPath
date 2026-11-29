/**
 * P2 gap 2 (docs/evidence/p2-gap2-admin-leaf-school-20261128.md): the ADR-007
 * SCHOOL leaf of the request snapshot comes from the principal's durable
 * school-scoped relationships, which include its CURRENT SCHOOL role grant
 * (OWNER-GRANT-001; invitation acceptance writes only the grant). Driven
 * through the real snapshot builder over the in-memory grant store; only
 * Prisma is a stand-in.
 */
import { randomUUID } from 'node:crypto';
import { resolveLeafSchool } from './leaf-school-resolution.helper';
import {
  buildRequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
} from './request-authorization-snapshot.helper';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import {
  ADMIN,
  GROUP_A,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  TENANT_A,
  TENANT_B,
  type GrantStoreFake,
} from './role-grants/role-grants.spec-helper';

const DAY = 86_400_000;

function world(
  over: {
    profileOrganizationId?: string | null;
    labels?: Array<string | null>;
  } = {},
) {
  const store = grantStoreFake();
  const prisma = () => ({
    ...requestSnapshotReads({
      tenantId: TENANT_A,
      organizationId: over.profileOrganizationId ?? null,
      roles: (over.labels ?? []).map((organization_id) => ({
        role: 'admin',
        tenant_id: TENANT_A,
        organization_id,
      })),
    }),
    access_grants: store.access_grants,
    access_grant_revocations: store.access_grant_revocations,
    platform_grant_revocations: store.platform_grant_revocations,
    organizations: store.organizations,
  });
  return { store, prisma };
}

async function leafOf(w: ReturnType<typeof world>): Promise<string | null> {
  const snapshot = await buildRequestAuthorizationSnapshot(
    w.prisma() as never,
    { subjectId: ADMIN, sessionId: 'session-1' },
  );
  return snapshot.leafSchoolId;
}

function schoolA(store: GrantStoreFake): Record<string, unknown> {
  const row = store.organizations.rows.find((o) => o.id === SCHOOL_A);
  if (!row) throw new Error('fixture: school A missing');
  return row;
}

function revoke(store: GrantStoreFake, grantId: unknown) {
  store.access_grant_revocations.rows.push({
    id: randomUUID(),
    tenant_id: TENANT_A,
    grant_id: grantId,
    created_at: new Date(),
  });
}

describe('P2 gap 2: the snapshot leaf reads the live SCHOOL grant of a grant-only principal', () => {
  it('a grant-only school administrator (no user_roles row, no profile school) resolves the granted leaf', async () => {
    const w = world();
    seedGrant(w.store, { principal_id: ADMIN, organization_id: SCHOOL_A });
    expect(await leafOf(w)).toBe(SCHOOL_A);
  });

  it('a grant-only teacher resolves its granted leaf the same way (any school role)', async () => {
    const w = world();
    seedGrant(w.store, { principal_id: ADMIN, role: 'teacher' });
    expect(await leafOf(w)).toBe(SCHOOL_A);
  });

  it('two grants in the same school still name one leaf', async () => {
    const w = world();
    seedGrant(w.store, { role: 'school_administrator' });
    seedGrant(w.store, { role: 'teacher' });
    expect(await leafOf(w)).toBe(SCHOOL_A);
  });

  it('deny by default: grants in two schools of the tenant resolve no leaf', async () => {
    const w = world();
    seedGrant(w.store, { organization_id: SCHOOL_A });
    seedGrant(w.store, { organization_id: SCHOOL_A2, role: 'teacher' });
    expect(await leafOf(w)).toBeNull();
  });

  it('a truncated grant read is never the complete set of schools: 200 live rows, then a live grant at a second school, resolve no leaf', async () => {
    // The read takes at most 200 LIVE rows ordered by id (row 87b: revoked
    // rows no longer count toward the cap): the window holds 200 live grants
    // at school A and cuts off the live grant at school A2.
    const w = world();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 200; n += 1) {
      seedGrant(w.store, { id: id(n), organization_id: SCHOOL_A });
    }
    seedGrant(w.store, {
      id: id(201),
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    expect(await leafOf(w)).toBeNull();
  });

  it('199 revoked rows, then live grants at two schools: the read is complete and the two schools resolve no single leaf (row 87b)', async () => {
    const w = world();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 199; n += 1) {
      const old = seedGrant(w.store, { id: id(n), organization_id: SCHOOL_A });
      revoke(w.store, old.id);
    }
    seedGrant(w.store, { id: id(200), organization_id: SCHOOL_A });
    seedGrant(w.store, {
      id: id(201),
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    expect(await leafOf(w)).toBeNull();
  });

  it('199 revoked rows, then ONE live grant: the live grant resolves its leaf (row 87b)', async () => {
    const w = world();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 199; n += 1) {
      const old = seedGrant(w.store, { id: id(n), organization_id: SCHOOL_A });
      revoke(w.store, old.id);
    }
    seedGrant(w.store, { id: id(200), organization_id: SCHOOL_A2 });
    expect(await leafOf(w)).toBe(SCHOOL_A2);
  });

  it('a revoked grant resolves no leaf', async () => {
    const w = world();
    const grant = seedGrant(w.store, {});
    revoke(w.store, grant.id);
    expect(await leafOf(w)).toBeNull();
  });

  it('an expired grant resolves no leaf', async () => {
    const w = world();
    seedGrant(w.store, {
      effective_from: new Date(Date.now() - 10 * DAY),
      effective_to: new Date(Date.now() - DAY),
    });
    expect(await leafOf(w)).toBeNull();
  });

  it('a not-yet-effective grant and a status-fenced grant resolve no leaf', async () => {
    const scheduled = world();
    seedGrant(scheduled.store, {
      effective_from: new Date(Date.now() + DAY),
    });
    expect(await leafOf(scheduled)).toBeNull();
    const fenced = world();
    seedGrant(fenced.store, { status: 'SUSPENDED' });
    expect(await leafOf(fenced)).toBeNull();
  });

  it('a revoked grant at a second school leaves the one live grant as the leaf', async () => {
    const w = world();
    seedGrant(w.store, { organization_id: SCHOOL_A });
    const other = seedGrant(w.store, {
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    revoke(w.store, other.id);
    expect(await leafOf(w)).toBe(SCHOOL_A);
  });

  it('the veto stays: a profile school that disagrees with the granted leaf resolves none; one that agrees keeps it', async () => {
    const disagree = world({ profileOrganizationId: SCHOOL_A2 });
    seedGrant(disagree.store, {});
    expect(await leafOf(disagree)).toBeNull();
    const agree = world({ profileOrganizationId: SCHOOL_A });
    seedGrant(agree.store, {});
    expect(await leafOf(agree)).toBe(SCHOOL_A);
  });

  it('a grant of another tenant, at a group root or at an inactive or archived school names nothing', async () => {
    const foreign = world();
    seedGrant(foreign.store, {
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    expect(await leafOf(foreign)).toBeNull();
    const group = world();
    seedGrant(group.store, { organization_id: GROUP_A });
    expect(await leafOf(group)).toBeNull();
    const inactive = world();
    schoolA(inactive.store).is_active = false;
    seedGrant(inactive.store, {});
    expect(await leafOf(inactive)).toBeNull();
    const archived = world();
    schoolA(archived.store).archived_at = new Date();
    seedGrant(archived.store, {});
    expect(await leafOf(archived)).toBeNull();
  });

  it('a grant naming another principal is not this principal’s relationship', async () => {
    const w = world();
    seedGrant(w.store, { principal_id: randomUUID() });
    expect(await leafOf(w)).toBeNull();
  });

  it('unchanged for label principals: one user_roles school is the leaf; a label and a grant at the same school agree', async () => {
    const label = world({ labels: [SCHOOL_A] });
    expect(await leafOf(label)).toBe(SCHOOL_A);
    const both = world({ labels: [SCHOOL_A] });
    seedGrant(both.store, {});
    expect(await leafOf(both)).toBe(SCHOOL_A);
  });

  it('unchanged for label principals: a label school keeps its leaf and the grant store is not consulted', async () => {
    const w = world({ labels: [SCHOOL_A] });
    seedGrant(w.store, { organization_id: SCHOOL_A2 });
    expect(await leafOf(w)).toBe(SCHOOL_A);
    // The only grant-store reads are the MFA population's (school
    // administrator and platform operator), never the all-roles leaf read.
    const roleFilters = w.store.access_grants.findMany.mock.calls.map(
      ([args]) => (args.where as { role?: unknown }).role,
    );
    expect(roleFilters).not.toContainEqual({
      in: expect.arrayContaining(['teacher']),
    });
    const twoLabels = world({ labels: [SCHOOL_A, SCHOOL_A2] });
    seedGrant(twoLabels.store, {});
    expect(await leafOf(twoLabels)).toBeNull();
  });

  it('a label row naming no school (null organization) does not stop the grant leaf', async () => {
    const w = world({ labels: [null] });
    seedGrant(w.store, {});
    expect(await leafOf(w)).toBe(SCHOOL_A);
  });

  it('a client-supplied tenant, school or principal on the request is ignored', async () => {
    const w = world();
    seedGrant(w.store, {});
    const request = {
      headers: {
        'x-tenant-id': TENANT_B,
        'x-school-id': SCHOOL_A2,
        'x-organization-id': SCHOOL_A2,
        'x-user-id': randomUUID(),
      },
      query: { tenant_id: TENANT_B, organization_id: SCHOOL_A2 },
      body: { tenant_id: TENANT_B, school_id: SCHOOL_A2, principal_id: 'x' },
      user: { sub: ADMIN, tenant_id: TENANT_B, school_id: SCHOOL_A2 },
    };
    const snapshot = await requestAuthorizationSnapshot(
      w.prisma() as never,
      request,
      { subjectId: ADMIN, sessionId: 'session-1' },
    );
    expect(snapshot?.leafSchoolId).toBe(SCHOOL_A);
    expect(snapshot?.tenantId).toBe(TENANT_A);
    expect(snapshot?.subjectId).toBe(ADMIN);
  });
});

describe('resolveLeafSchool: the final organization gate and the incomplete-read rule', () => {
  function direct(store: GrantStoreFake) {
    return {
      access_grants: store.access_grants,
      access_grant_revocations: store.access_grant_revocations,
      platform_grant_revocations: store.platform_grant_revocations,
      organizations: store.organizations,
      profiles: store.profiles,
    };
  }
  const labelled = (store: GrantStoreFake, organizationId: string) =>
    resolveLeafSchool(direct(store) as never, TENANT_A, ADMIN, null, [
      { organization_id: organizationId },
    ]);

  it('an active school of the tenant named by a label is the leaf', async () => {
    const w = world();
    expect((await labelled(w.store, SCHOOL_A)).leafSchoolId).toBe(SCHOOL_A);
  });

  it('a label naming a group root resolves no leaf', async () => {
    const w = world();
    expect((await labelled(w.store, GROUP_A)).leafSchoolId).toBeNull();
  });

  it('a label naming an inactive school resolves no leaf', async () => {
    const w = world();
    schoolA(w.store).is_active = false;
    expect((await labelled(w.store, SCHOOL_A)).leafSchoolId).toBeNull();
  });

  it('a label naming an organization that does not exist resolves no leaf', async () => {
    const w = world();
    expect((await labelled(w.store, randomUUID())).leafSchoolId).toBeNull();
  });

  it('a label naming a school of another tenant resolves no leaf', async () => {
    const w = world();
    expect((await labelled(w.store, SCHOOL_B)).leafSchoolId).toBeNull();
  });

  it('the organization lookup is predicated on the candidate and the tenant', async () => {
    const w = world();
    const findFirst = jest.spyOn(w.store.organizations, 'findFirst');
    await labelled(w.store, SCHOOL_A);
    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(findFirst.mock.calls[0][0]).toMatchObject({
      where: { id: SCHOOL_A, tenant_id: TENANT_A },
    });
  });

  it('a grant read that hit its row cap names no school and never reaches the organization lookup', async () => {
    const w = world();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    // The read pages past revoked grants, so only live grants fill the cap:
    // 199 live grants plus the two below make 201, over the 200 cap.
    for (let n = 1; n <= 199; n += 1) {
      seedGrant(w.store, { id: id(n), organization_id: SCHOOL_A });
    }
    seedGrant(w.store, { id: id(200), organization_id: SCHOOL_A });
    seedGrant(w.store, {
      id: id(201),
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    // Every id resolves to an active school here, so the only thing that can
    // keep the leaf null is the incomplete-read rule itself.
    const findFirst = jest.fn(async () => ({
      id: SCHOOL_A,
      type: 'school',
      is_active: true,
    }));
    const prisma = {
      ...direct(w.store),
      organizations: { ...w.store.organizations, findFirst },
    };
    const resolved = await resolveLeafSchool(
      prisma as never,
      TENANT_A,
      ADMIN,
      null,
      [],
    );
    expect(resolved.leafSchoolId).toBeNull();
    expect(resolved.schoolGrants?.complete).toBe(false);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('a complete grant read of one school resolves that school through the organization lookup', async () => {
    const w = world();
    seedGrant(w.store, {});
    const resolved = await resolveLeafSchool(
      direct(w.store) as never,
      TENANT_A,
      ADMIN,
      null,
      [],
    );
    expect(resolved.schoolGrants?.complete).toBe(true);
    expect(resolved.leafSchoolId).toBe(SCHOOL_A);
  });
});
