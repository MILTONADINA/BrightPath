import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';
import { UsersService } from './users.service';
import { assignRoleInActorScope } from './user-role-grant.helper';
import { replaceUserRoleSet } from './user-role-set-replacement.helper';
import { deprovisionProfile } from './users-deprovision.helper';
import { getAllTenantProfilesWithRoles } from './users-profile-roles-complete.helper';

/*
 * Reproduction specs for the users-module convergence candidates (cycles 1-2).
 * Each fake evaluates the real Prisma `where` predicates it receives; an
 * operator it does not model throws, so no predicate is silently ignored.
 * Every test here is expected to FAIL on the current code (BINDING candidates).
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown> | undefined;

const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};
const SCHOOL_A: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function matches(row: Row, where: Where): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'AND')
      return (value as Row[]).every((w) => matches(row, w as Row));
    if (key === 'OR')
      return (value as Row[]).some((w) => matches(row, w as Row));
    const cell = row[key] ?? null;
    if (value === null) return cell === null;
    if (typeof value === 'object') {
      const op = value as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
      if ('not' in op) return op.not === null ? cell !== null : cell !== op.not;
      throw new Error(`unmodelled where operator in ${key}`);
    }
    return cell === value;
  });
}

const byNameThenId = (a: Row, b: Row): number => {
  const ka = `${String(a.full_name)}\u0000${String(a.id)}`;
  const kb = `${String(b.full_name)}\u0000${String(b.id)}`;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
};

describe('users directory completeness (INV-TRUTH-004)', () => {
  it('GET /users does not present a capped 100-row list as the complete directory', async () => {
    const rows: Row[] = Array.from({ length: 150 }, (_, i) => ({
      id: `u${i}`,
      tenant_id: 't1',
      organization_id: null,
      full_name: `p${i}`,
    }));
    const prisma = {
      profiles: {
        findMany: jest.fn(
          async ({ where, take }: { where: Where; take?: number }) =>
            rows.filter((r) => matches(r, where)).slice(0, take ?? rows.length),
        ),
      },
    };
    const service = new UsersService(
      prisma as unknown as PrismaService,
      new UsersProfileService(prisma as unknown as PrismaService),
      {} as never,
    );

    const result = await service.findAll('t1', TENANT_WIDE);

    expect(!Array.isArray(result) || result.length === 150).toBe(true);
  });
});

describe('tenant profile sweep snapshot (INV-TRUTH-007)', () => {
  it('returns every tenant profile when one is renamed between page reads', async () => {
    const rows: Row[] = Array.from({ length: 501 }, (_, i) => {
      const n = String(i).padStart(3, '0');
      return {
        id: `u${n}`,
        tenant_id: 't1',
        organization_id: null,
        full_name: `p${n}`,
      };
    });
    let calls = 0;
    const prisma = {
      profiles: {
        findMany: jest.fn(
          async ({
            where,
            skip,
            take,
          }: {
            where: Where;
            skip: number;
            take: number;
          }) => {
            calls += 1;
            // Rename a not-yet-read profile to sort before the first page.
            if (calls === 2) {
              const late = rows.find((r) => r.id === 'u500');
              if (late) late.full_name = 'a';
            }
            return rows
              .filter((r) => matches(r, where))
              .sort(byNameThenId)
              .slice(skip, skip + take)
              .map(clone);
          },
        ),
      },
      user_roles: { findMany: jest.fn(async () => []) },
    };

    const profiles = await getAllTenantProfilesWithRoles(
      prisma as unknown as PrismaService,
      't1',
      TENANT_WIDE,
    );

    expect(profiles.map((p) => p.id).sort()).toEqual(
      rows.map((r) => r.id).sort(),
    );
  });
});

describe('role grant target scope (INV-TENANCY-002)', () => {
  it('a school-A admin cannot grant a role to a user who has no school-A profile', async () => {
    const profiles: Row[] = [
      { id: 'target-b', tenant_id: 'tenant-1', organization_id: 'school-b' },
    ];
    const roleRows: Row[] = [
      {
        user_id: 'actor-a',
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        role: 'admin',
      },
    ];
    const client = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(client)),
      profiles: {
        findFirst: jest.fn(async ({ where }: { where: Where }) => {
          const hit = profiles.find((p) => matches(p, where));
          return hit ? clone(hit) : null;
        }),
      },
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: Where }) =>
          roleRows.filter((r) => matches(r, where)).map(clone),
        ),
        findFirst: jest.fn(async () => null),
        create: jest.fn(async () => ({ id: 'new-row' })),
      },
    };

    await expect(
      assignRoleInActorScope(client as unknown as PrismaService, {
        tenantId: 'tenant-1',
        targetUserId: 'target-b',
        requestedRole: 'teacher',
        actorUserId: 'actor-a',
      }),
    ).rejects.toThrow();
    expect(client.user_roles.create).not.toHaveBeenCalled();
  });
});

describe('deprovision survivor keeps the tenant boundary (INV-TENANCY-002)', () => {
  it('a tenant-A school admin deprovisioning a user never re-points the profile to another tenant', async () => {
    const client: Record<string, any> = {
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: { user_id: string } }) =>
          where.user_id === 'admin-a'
            ? [{ role: 'admin', organization_id: 'school-a' }]
            : [{ role: 'teacher', organization_id: 'school-a' }],
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest
          .fn()
          .mockResolvedValue({ tenant_id: 't2', organization_id: 'school-c' }),
      },
      profiles: { update: jest.fn().mockResolvedValue({ id: 'u-target' }) },
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        upsert: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({}),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { target_is_owner: false, owner_would_remain: true },
        ]),
    };
    client.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work(client),
    );

    await deprovisionProfile(
      client as unknown as PrismaService,
      't1',
      'u-target',
      'admin-a',
    );

    const data = client.profiles.update.mock.calls[0][0].data as Row;
    expect(data.tenant_id).not.toBe('t2');
  });
});

describe('profile identity is the auth identity (INV-TENANCY-002 / auth)', () => {
  it('creating a profile for an auth account takes the auth account email', async () => {
    const auth: Row = { id: 'u-x', email: 'real@x.test' };
    const stored: Row[] = [];
    const client = {
      auth_users: {
        findUnique: jest.fn(async ({ where }: { where: Where }) =>
          matches(auth, where) ? clone(auth) : null,
        ),
      },
      profiles: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          stored.push({ ...data });
          return clone(data);
        }),
      },
    };
    const service = new UsersService(
      client as unknown as PrismaService,
      new UsersProfileService(client as unknown as PrismaService),
      {} as never,
    );

    await service.create('t1', {
      id: 'u-x',
      email: 'typed-by-admin@x.test',
    } as never);

    expect(stored[0].email).toBe(auth.email);
  });

  it('replacing a user account email also updates the auth identity email', async () => {
    const profile: Row = {
      id: 'target',
      tenant_id: 't1',
      email: 'old@x.test',
      full_name: 'T',
      phone: null,
      organization_id: null,
    };
    const auth: Row = { id: 'target', email: 'old@x.test' };
    const roleRows: Row[] = [
      {
        id: 'ar',
        user_id: 'actor',
        tenant_id: 't1',
        organization_id: null,
        role: 'admin',
      },
      {
        id: 'tr',
        user_id: 'target',
        tenant_id: 't1',
        organization_id: null,
        role: 'teacher',
      },
    ];
    const client = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(client)),
      profiles: {
        findFirst: jest.fn(async ({ where }: { where: Where }) =>
          matches(profile, where) ? clone(profile) : null,
        ),
        updateMany: jest.fn(
          async ({ where, data }: { where: Where; data: Row }) => {
            if (!matches(profile, where)) return { count: 0 };
            Object.assign(profile, data);
            return { count: 1 };
          },
        ),
      },
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: Where }) =>
          roleRows.filter((r) => matches(r, where)).map(clone),
        ),
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    await replaceUserRoleSet({
      prisma: client as unknown as PrismaService,
      tenantId: 't1',
      userId: 'target',
      actorUserId: 'actor',
      desired: ['teacher'],
      profile: { email: 'new@x.test' },
    });

    // Nothing in the replacement path touches auth; the auth row keeps old@.
    expect(auth.email).toBe(profile.email);
  });
});

describe('school-scoped create is readable by its creator (INV-TENANCY-002)', () => {
  it('a school-A admin can read back a profile it just created', async () => {
    const store: Row[] = [];
    const client = {
      profiles: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          // No organization_id is written, so the column is NULL.
          const row: Row = { organization_id: null, ...data };
          store.push(row);
          return clone(row);
        }),
        findFirst: jest.fn(async ({ where }: { where: Where }) => {
          const hit = store.find((r) => matches(r, where));
          return hit ? clone(hit) : null;
        }),
      },
    };
    const service = new UsersService(
      client as unknown as PrismaService,
      new UsersProfileService(client as unknown as PrismaService),
      {} as never,
    );

    await service.create('t1', { id: 'u-new', email: 'new@x.test' } as never);

    await expect(
      service.findOne('t1', 'u-new', SCHOOL_A),
    ).resolves.toMatchObject({ id: 'u-new' });
  });
});
