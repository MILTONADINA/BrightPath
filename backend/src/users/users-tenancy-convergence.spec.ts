import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';
import { UsersService } from './users.service';
import { assignRoleInActorScope } from './user-role-grant.helper';
import { deprovisionProfile } from './users-deprovision.helper';
import {
  assuranceTxModels,
  authorityAwareQueryRaw,
} from './users-assurance.spec-helper';

/*
 * Regression specs for the INV-TENANCY-002 findings users-11, users-13 and
 * users-14 (ledger). Each test was a failing repro in 91054e441
 * (users-convergence.repro.spec.ts); assertions are carried over unchanged.
 * Fakes evaluate the real Prisma `where` predicates they receive.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown> | undefined;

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
  it('a tenant-A school admin leaves only the proven surviving tenant context', async () => {
    // The leaver and the admin hold role rows only: the grant tables are empty,
    // so ending grants finds nothing and no grant keeps the identity.
    const grants: Row[] = [];
    const client: Record<string, any> = {
      access_grants: {
        findMany: jest.fn(async ({ where }: { where: Where }) =>
          grants.filter((row) => matches(row, where)),
        ),
      },
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: { user_id: string } }) =>
          where.user_id === 'admin-a'
            ? [{ role: 'admin', organization_id: 'school-a' }]
            : [{ role: 'teacher', organization_id: 'school-a' }],
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        // First count: the actor-scoped landing check. Second: the deliberate
        // cross-tenant read that selects the global-disable branch
        // (INV-TENANCY-001, class IDENTITY_LIFECYCLE) — one grant survives.
        count: jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1),
        findFirst: jest
          .fn()
          .mockResolvedValue({ tenant_id: 't2', organization_id: 'school-c' }),
      },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'u-target' }),
        update: jest.fn().mockResolvedValue({ id: 'u-target' }),
      },
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        upsert: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({}),
      },
      ...assuranceTxModels(),
      // INV-AUTHZ-355: a removal ends any operator grant and records it.
      control_plane_audit_facts: { create: jest.fn() },
      session_elevations: { updateMany: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: authorityAwareQueryRaw([
        { target_is_owner: false, owner_would_remain: true },
      ]),
    };
    client.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work(client),
    );

    const supabase = {
      auth: { admin: { updateUserById: jest.fn() } },
    } as never;
    const result = await deprovisionProfile(
      client as unknown as PrismaService,
      supabase,
      't1',
      'u-target',
      'admin-a',
    );

    expect(result).toEqual({ id: 'u-target', removed: true });
    const data = client.profiles.update.mock.calls[0][0].data as Row;
    expect(data.tenant_id).toBe('t2');
    expect(data.organization_id).toBe('school-c');
    expect(data.school_id).toBe('school-c');
  });
});

describe('school-scoped create is readable by its creator (INV-TENANCY-002)', () => {
  it('a school-A admin can read back a profile it just created', async () => {
    const store: Row[] = [];
    const client = {
      // INV-TENANCY-026/027: the sign-in identity and a pending invitation.
      auth_users: {
        findUnique: jest.fn().mockResolvedValue({ email: 'new@x.test' }),
      },
      // INV-SEC-109: the provider confirmed the account's address.
      $queryRaw: jest.fn().mockResolvedValue([{ email: 'new@x.test' }]),
      user_invitations_v2: {
        findFirst: jest.fn().mockResolvedValue({ id: 'inv-1' }),
      },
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

    await service.create(
      't1',
      { id: 'u-new', email: 'new@x.test' } as never,
      SCHOOL_A,
    );

    await expect(
      service.findOne('t1', 'u-new', SCHOOL_A),
    ).resolves.toMatchObject({ id: 'u-new' });
  });
});
