import { BadRequestException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';
import { UsersService } from './users.service';
import { replaceUserRoleSet } from './user-role-set-replacement.helper';

/*
 * INV-TENANCY-026: the profile email is the sign-in identity email.
 * users-15: admin create stores the auth identity email, never a differing
 *           admin-typed value.
 * users-16: a directory edit cannot change the profile email, so it can never
 *           diverge from the address the account signs in with.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown> | undefined;

const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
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
      throw new Error(`unmodelled where operator in ${key}`);
    }
    return cell === value;
  });
}

function serviceFor(client: unknown): UsersService {
  return new UsersService(
    client as PrismaService,
    new UsersProfileService(client as PrismaService),
    {} as never,
  );
}

describe('admin create binds the profile email to the auth identity (INV-TENANCY-026)', () => {
  function createClient(auth: Row, stored: Row[]) {
    return {
      auth_users: {
        findUnique: jest.fn(async ({ where }: { where: Where }) =>
          matches(auth, where) ? clone(auth) : null,
        ),
      },
      // INV-SEC-109: the provider confirmed the account's address.
      $queryRaw: jest.fn(async () => [{ email: auth.email }]),
      user_invitations_v2: {
        // Pending invitation exists, so the email check is what is under test.
        findFirst: jest.fn(async () => ({ id: 'inv-1' })),
      },
      profiles: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          stored.push({ ...data });
          return clone(data);
        }),
      },
    };
  }

  it('rejects an admin-typed email that differs from the auth identity and writes nothing', async () => {
    const auth: Row = { id: 'u-x', email: 'real@x.test' };
    const stored: Row[] = [];
    const service = serviceFor(createClient(auth, stored));

    await expect(
      service.create('t1', {
        id: 'u-x',
        email: 'typed-by-admin@x.test',
      } as never),
    ).rejects.toThrow(BadRequestException);
    expect(stored).toEqual([]);
  });

  it('stores the auth identity email when the requested email matches it', async () => {
    const auth: Row = { id: 'u-x', email: 'real@x.test' };
    const stored: Row[] = [];
    const service = serviceFor(createClient(auth, stored));

    await service.create('t1', { id: 'u-x', email: 'REAL@x.test' } as never);

    expect(stored[0].email).toBe(auth.email);
  });
});

describe('directory edits cannot change the profile email (INV-TENANCY-026)', () => {
  function replacementClient(profile: Row, auth: Row) {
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
    const client: Row = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(client)),
      auth_users: {
        findUnique: jest.fn(async ({ where }: { where: Where }) =>
          matches(auth, where) ? clone(auth) : null,
        ),
      },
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
    return client;
  }

  it('rejects an account email change on the replacement path and keeps profile and auth in step', async () => {
    const profile: Row = {
      id: 'target',
      tenant_id: 't1',
      email: 'old@x.test',
      full_name: 'T',
      phone: null,
      organization_id: null,
    };
    const auth: Row = { id: 'target', email: 'old@x.test' };
    const client = replacementClient(profile, auth);

    await expect(
      replaceUserRoleSet({
        prisma: client as unknown as PrismaService,
        tenantId: 't1',
        userId: 'target',
        actorUserId: 'actor',
        desired: ['teacher'],
        expected: [],
        profile: { email: 'new@x.test' },
      }),
    ).rejects.toThrow(BadRequestException);

    expect(profile.email).toBe('old@x.test');
    expect(auth.email).toBe(profile.email);
  });

  it('accepts an unchanged email on the replacement path without changing it', async () => {
    const profile: Row = {
      id: 'target',
      tenant_id: 't1',
      email: 'old@x.test',
      full_name: 'T',
      phone: null,
      organization_id: null,
    };
    const auth: Row = { id: 'target', email: 'old@x.test' };
    const client = replacementClient(profile, auth);

    await replaceUserRoleSet({
      prisma: client as unknown as PrismaService,
      tenantId: 't1',
      userId: 'target',
      actorUserId: 'actor',
      desired: ['teacher'],
      expected: [],
      profile: { full_name: 'Renamed', email: 'OLD@x.test' },
    });

    expect(profile.email).toBe('old@x.test');
    expect(profile.full_name).toBe('Renamed');
  });

  it('PUT /profiles/:id refuses an email change and writes nothing', async () => {
    const prisma = {
      profiles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'u1',
          email: 'old@x.test',
        }),
        update: jest.fn(),
      },
    };

    await expect(
      serviceFor(prisma).update(
        't1',
        'u1',
        { email: 'new@x.test' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.profiles.update).not.toHaveBeenCalled();
  });

  it('PUT /profiles/:id keeps the stored email when the email is unchanged', async () => {
    const prisma = {
      profiles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'u1',
          email: 'old@x.test',
        }),
        update: jest.fn().mockResolvedValue({ id: 'u1' }),
      },
    };

    await serviceFor(prisma).update(
      't1',
      'u1',
      { email: 'old@x.test', full_name: 'Ada' },
      TENANT_WIDE,
    );

    expect(prisma.profiles.update).toHaveBeenCalledWith(
      expect.objectContaining({
        // INV-TENANCY-001: the write carries the tenant it was proven in.
        where: { id: 'u1', tenant_id: 't1' },
        data: expect.objectContaining({
          email: 'old@x.test',
          full_name: 'Ada',
        }),
      }),
    );
  });
});
