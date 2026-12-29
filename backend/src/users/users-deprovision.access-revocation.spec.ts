import { ForbiddenException, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { deprovisionProfile } from './users-deprovision.helper';
import {
  assuranceTxModels,
  authorityAwareQueryRaw,
  rawSqlText,
} from './users-assurance.spec-helper';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';
import { noCanonicalGrants } from '../staff/no-canonical-grants.spec-helper';

/**
 * C21 / AUTH-049 (H2) and the provider-ban half of AUTH-048 (H1).
 *
 * The fake keeps ONE in-memory user_roles table that the deprovision writes
 * mutate and the per-request authorization read
 * (`assertActorScopedToOrganization` -> `resolveActorRoleRows`) reads, so the
 * test observes the real "removed, then next request" sequence rather than two
 * unrelated mock answers.
 */
type Row = {
  id: number;
  user_id: string;
  tenant_id: string | null;
  organization_id: string | null;
  role: string;
};
type Where = {
  user_id?: string;
  tenant_id?: string | null | { not: null };
  organization_id?: string | null | { in: string[] };
};

function matches(row: Row, where: Where): boolean {
  if (where.user_id !== undefined && row.user_id !== where.user_id)
    return false;
  if ('tenant_id' in where) {
    const t = where.tenant_id;
    if (t && typeof t === 'object') {
      if (row.tenant_id === null) return false;
    } else if (row.tenant_id !== t) return false;
  }
  if ('organization_id' in where) {
    const o = where.organization_id;
    if (o && typeof o === 'object') {
      if (!row.organization_id || !o.in.includes(row.organization_id))
        return false;
    } else if (row.organization_id !== o) return false;
  }
  return true;
}

function makeStore(rows: Row[]) {
  let table = [...rows];
  const user_roles = {
    findMany: jest.fn(
      ({ where, distinct }: { where: Where; distinct?: (keyof Row)[] }) => {
        const hits = table.filter((r) => matches(r, where));
        if (!distinct) return Promise.resolve(hits);
        const seen = new Set<string>();
        return Promise.resolve(
          hits.filter((r) => {
            const key = distinct.map((k) => String(r[k])).join('|');
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          }),
        );
      },
    ),
    findFirst: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(
        table.filter((r) => matches(r, where)).sort((a, b) => a.id - b.id)[0] ??
          null,
      ),
    ),
    count: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(table.filter((r) => matches(r, where)).length),
    ),
    deleteMany: jest.fn(({ where }: { where: Where }) => {
      const before = table.length;
      table = table.filter((r) => !matches(r, where));
      return Promise.resolve({ count: before - table.length });
    }),
  };
  const models = {
    user_roles,
    profiles: {
      update: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn().mockResolvedValue({ id: 'u-target' }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      upsert: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
    },
    ...assuranceTxModels(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: authorityAwareQueryRaw([
      { target_is_owner: false, owner_would_remain: true },
    ]),
  };
  noCanonicalGrants(models);
  const client = {
    ...models,
    $transaction: jest.fn((work: (tx: unknown) => unknown) => work(models)),
  };
  return {
    client,
    user_roles,
    profiles: client.profiles,
    queryRaw: client.$queryRaw,
    rows: () => table,
  };
}

const supabaseDouble = (
  updateUserById: jest.Mock = jest.fn().mockResolvedValue({ error: null }),
) => ({
  fake: { auth: { admin: { updateUserById } } },
  updateUserById,
});

const SUPABASE = 'SUPABASE_ADMIN_CLIENT';

/**
 * Bind the fakes to the production parameter types through Nest DI (the same
 * seam the companion strategy spec uses) instead of a type-erasing cast.
 */
async function wire(
  prismaFake: object,
  supabaseFake: object = supabaseDouble().fake,
): Promise<{ prisma: PrismaService; supabase: SupabaseClient }> {
  const ref = await Test.createTestingModule({
    providers: [
      { provide: PrismaService, useValue: prismaFake },
      { provide: SUPABASE, useValue: supabaseFake },
    ],
  }).compile();
  return {
    prisma: ref.get(PrismaService),
    supabase: ref.get<SupabaseClient>(SUPABASE),
  };
}

const TEACHER = ['teacher'];

describe('user deprovision access revocation (AUTH-049 / AUTH-048)', () => {
  const multiSchool = (): Row[] => [
    {
      id: 1,
      user_id: 'admin-a',
      tenant_id: 't1',
      organization_id: 'school-a',
      role: 'admin',
    },
    {
      id: 2,
      user_id: 'admin-b',
      tenant_id: 't1',
      organization_id: 'school-b',
      role: 'admin',
    },
    {
      id: 3,
      user_id: 'u-target',
      tenant_id: 't1',
      organization_id: 'school-a',
      role: 'teacher',
    },
    {
      id: 4,
      user_id: 'u-target',
      tenant_id: 't1',
      organization_id: 'school-b',
      role: 'teacher',
    },
  ];

  it('AUTH-049: removing the school-A grant denies school-A on the very next request while school-B still resolves', async () => {
    const store = makeStore(multiSchool());
    const supabase = supabaseDouble();
    const wired = await wire(store.client, supabase.fake);
    // Before: the target is authorized in both schools.
    await expect(
      assertActorScopedToOrganization(
        wired.prisma,
        't1',
        'u-target',
        'school-a',
        TEACHER,
      ),
    ).resolves.toBeUndefined();

    await deprovisionProfile(
      wired.prisma,
      wired.supabase,
      't1',
      'u-target',
      'admin-a',
    );

    // After: the live per-request read refuses school A (403) at once...
    await expect(
      assertActorScopedToOrganization(
        wired.prisma,
        't1',
        'u-target',
        'school-a',
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // ...and school B is untouched (200).
    await expect(
      assertActorScopedToOrganization(
        wired.prisma,
        't1',
        'u-target',
        'school-b',
        TEACHER,
      ),
    ).resolves.toBeUndefined();
    expect(store.rows().filter((r) => r.user_id === 'u-target')).toEqual([
      expect.objectContaining({ organization_id: 'school-b' }),
    ]);
    // The authority generation is bumped so snapshot caches cannot replay A.
    expect(
      store.queryRaw.mock.calls.some(([q]) =>
        rawSqlText(q).includes('authority_generations'),
      ),
    ).toBe(true);
    // The profile context moves to the surviving school, never stays on A.
    expect(store.profiles.update).toHaveBeenCalledWith({
      where: { id: 'u-target' },
      data: expect.objectContaining({
        tenant_id: 't1',
        organization_id: 'school-b',
        school_id: 'school-b',
      }),
    });
    // Not globally disabled: no provider ban for a user still in school B.
    expect(supabase.updateUserById).not.toHaveBeenCalled();
  });

  it('AUTH-049: a school-A admin cannot touch a user whose access is only in school B', async () => {
    const rows = multiSchool().filter((r) => r.id !== 3);
    const store = makeStore(rows);
    const wired = await wire(store.client);
    await expect(
      deprovisionProfile(
        wired.prisma,
        wired.supabase,
        't1',
        'u-target',
        'admin-a',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(store.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(store.rows()).toEqual(rows);
    await expect(
      assertActorScopedToOrganization(
        wired.prisma,
        't1',
        'u-target',
        'school-b',
        TEACHER,
      ),
    ).resolves.toBeUndefined();
  });

  describe('AUTH-048: provider ban after a global disable', () => {
    const onlyGrant = (): Row[] => [
      {
        id: 1,
        user_id: 'admin-1',
        tenant_id: 't1',
        organization_id: null,
        role: 'admin',
      },
      {
        id: 2,
        user_id: 'u-target',
        tenant_id: 't1',
        organization_id: 'school-a',
        role: 'teacher',
      },
    ];
    let errorSpy: jest.SpyInstance;
    beforeEach(() => {
      errorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
    });
    afterEach(() => errorSpy.mockRestore());

    it('AUTH-048: archives the profile and bans the provider identity', async () => {
      const store = makeStore(onlyGrant());
      const supabase = supabaseDouble();
      const wired = await wire(store.client, supabase.fake);
      await deprovisionProfile(
        wired.prisma,
        wired.supabase,
        't1',
        'u-target',
        'admin-1',
      );
      expect(store.profiles.update).toHaveBeenCalledWith({
        where: { id: 'u-target' },
        data: expect.objectContaining({ status: 'archived' }),
      });
      expect(supabase.updateUserById).toHaveBeenCalledWith('u-target', {
        ban_duration: '876000h',
      });
      expect(errorSpy).not.toHaveBeenCalled();
    });

    it('AUTH-048: a resolved provider-ban { error } is surfaced as an error signal, not swallowed', async () => {
      const store = makeStore(onlyGrant());
      const supabase = supabaseDouble(
        jest.fn().mockResolvedValue({ error: { message: 'provider down' } }),
      );
      const wired = await wire(store.client, supabase.fake);
      await expect(
        deprovisionProfile(
          wired.prisma,
          wired.supabase,
          't1',
          'u-target',
          'admin-1',
        ),
      ).resolves.toEqual({ id: 'u-target', removed: true });
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('auth ban failed for user u-target'),
      );
      // The committed archive still denies every API request (strategy 401).
      expect(store.profiles.update).toHaveBeenCalledWith({
        where: { id: 'u-target' },
        data: expect.objectContaining({ status: 'archived' }),
      });
    });

    it('AUTH-048: a thrown provider-ban failure is surfaced as an error signal, not swallowed', async () => {
      const store = makeStore(onlyGrant());
      const supabase = supabaseDouble(
        jest.fn().mockRejectedValue(new Error('timeout')),
      );
      const wired = await wire(store.client, supabase.fake);
      await expect(
        deprovisionProfile(
          wired.prisma,
          wired.supabase,
          't1',
          'u-target',
          'admin-1',
        ),
      ).resolves.toEqual({ id: 'u-target', removed: true });
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('auth ban failed for user u-target'),
      );
    });
  });
});
