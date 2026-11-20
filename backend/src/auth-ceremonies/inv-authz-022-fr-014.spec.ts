import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import { attachSnapshot, readSnapshot } from './authorization-snapshot.helper';
import { decideOperation } from './capability-decision.helper';

const TENANT = '10000000-0000-4000-8000-000000000014';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000015';
const SCHOOL = '20000000-0000-4000-8000-000000000014';
const SUBJECT = '30000000-0000-4000-8000-000000000014';

function service(
  over: { status?: string; tenantStatus?: string; sub?: string } = {},
) {
  const reads = { users: [] as unknown[], tenants: [] as unknown[] };
  const prisma = {
    public_users: {
      findFirst: jest.fn(async (args: unknown) => {
        reads.users.push(args);
        return {
          status: over.status ?? 'active',
          deleted_at: null,
          tenant_id: TENANT,
        };
      }),
    },
    tenants: {
      findFirst: jest.fn(async (args: unknown) => {
        reads.tenants.push(args);
        return {
          status: over.tenantStatus ?? 'active',
          subscription_status: over.sub ?? 'active',
        };
      }),
    },
  };
  return {
    svc: new AuthorizationSnapshotService(prisma as unknown as PrismaService),
    prisma,
    reads,
  };
}
const session = {
  subjectId: SUBJECT,
  assurance: 'aal1' as const,
  leafSchoolId: SCHOOL,
};
const need = {
  capability: 'application.submit',
  tenantId: TENANT,
  leafSchoolId: SCHOOL,
};

describe('INV-AUTHZ-022 FR-014: one immutable authorization snapshot per request', () => {
  it('INV-AUTHZ-022 FR-014: the second forRequest on one request returns the same frozen snapshot without re-reading live state', async () => {
    const { svc, prisma } = service();
    const req = {};
    const first = await svc.forRequest(req, session);
    const reads = prisma.public_users.findFirst.mock.calls.length;
    const second = await svc.forRequest(req, {
      ...session,
      assurance: 'aal2',
      leafSchoolId: null,
    });
    expect(second).toBe(first);
    expect(prisma.public_users.findFirst.mock.calls.length).toBe(reads);
    expect(Object.isFrozen(first)).toBe(true);
    expect(first.assurance).toBe('aal1');
    expect(first.leafSchoolId).toBe(SCHOOL);
    expect(() => attachSnapshot(req, first)).toThrow();
    expect(readSnapshot(req)).toBe(first);
  });

  it('INV-AUTHZ-022 FR-014: a snapshot of another subject on the request fails closed', async () => {
    const { svc } = service();
    const req = {};
    await svc.forRequest(req, session);
    await expect(
      svc.forRequest(req, {
        ...session,
        subjectId: '30000000-0000-4000-8000-000000000099',
      }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CAPABILITY_DENIED },
    });
  });

  it('INV-AUTHZ-022 FR-014: no capability source is bound, so even a matching scope is denied (nothing from a token label or role)', async () => {
    const { svc } = service();
    const snap = await svc.forRequest({}, session);
    expect(snap.capabilities.size).toBe(0);
    expect(() => svc.require(snap, need)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: ErrorCode.AUTH_CAPABILITY_DENIED,
        }),
      }),
    );
  });
});

describe('INV-TENANCY-001 FR-014: authority is read live, keyed by the subject and its own tenant', () => {
  it('INV-TENANCY-001 FR-014: the tenant read uses the tenant id from the live user row, not any caller field', async () => {
    const { svc, reads } = service();
    await svc.forRequest({}, { ...session, subjectId: SUBJECT });
    expect(reads.users[0]).toMatchObject({ where: { id: SUBJECT } });
    expect(reads.tenants[0]).toMatchObject({ where: { id: TENANT } });
    expect(JSON.stringify(reads.tenants)).not.toContain(OTHER_TENANT);
  });

  // OWNER-GRANT-001 is undecided: no grant table exists, so the grant source is
  // the only boundary stubbed here; every other live read is the real service.
  const withGrant = (over: Parameters<typeof service>[0] = {}) => {
    const t = service(over);
    jest.spyOn(t.svc, 'grants').mockResolvedValue(['application.submit']);
    return t.svc;
  };

  it('INV-TENANCY-001 FR-014: with the exact grant, the matching tenant and leaf school is allowed', async () => {
    const svc = withGrant();
    const snap = await svc.forRequest({}, session);
    expect(() => svc.require(snap, need)).not.toThrow();
  });

  it.each([
    [{ status: 'suspended' }, 'NO_PRINCIPAL'],
    [{ tenantStatus: 'suspended' }, 'TENANT_INACTIVE'],
    [{ sub: 'canceled' }, 'SUBSCRIPTION_INACTIVE'],
  ])(
    'INV-TENANCY-001 FR-014: live state %j denies with %s',
    async (over, reason) => {
      const svc = withGrant(over);
      const snap = await svc.forRequest({}, session);
      expect(decideOperation(snap, need)).toEqual({ allowed: false, reason });
    },
  );

  it('INV-TENANCY-001 FR-014: a resource in another tenant or school is denied (a null school is no wildcard)', async () => {
    const svc = withGrant();
    const snap = await svc.forRequest({}, session);
    for (const wrong of [
      { tenantId: OTHER_TENANT },
      { leafSchoolId: null },
      { leafSchoolId: OTHER_TENANT },
    ]) {
      expect(decideOperation(snap, { ...need, ...wrong })).toEqual({
        allowed: false,
        reason: 'SCOPE_MISMATCH',
      });
    }
  });
});
