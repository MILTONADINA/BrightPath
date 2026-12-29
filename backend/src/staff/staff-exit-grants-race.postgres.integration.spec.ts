/**
 * FR-019 (features/feature-30-principal-capabilities.md): a grant written for
 * the leaver, or a revocation at the school, that commits while a removal runs
 * is not overtaken by it. Two connections on a real PostgreSQL: an in-process
 * database has one backend and cannot show the race.
 *
 * Needs BP_EXIT_RACE_POSTGRES_URL: a local database named
 * brightpath_exit_race_* that already holds the whole migration chain.
 */
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { issueRoleGrant } from '../auth/role-grants/role-grant-issue.helper';
import { revokeRoleGrant } from '../auth/role-grants/role-grant-revoke.helper';
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { deprovisionProfile } from '../users/users-deprovision.helper';
import { fenceStaffExit } from './staff-offboarding.helper';

jest.setTimeout(120_000);

const ENV = 'BP_EXIT_RACE_POSTGRES_URL';
function databaseUrl(): string {
  const raw = process.env[ENV];
  if (!raw) throw new Error(`${ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !/^brightpath_exit_race_[a-z0-9_]+$/.test(url.pathname.slice(1))
  )
    throw new Error('FR-019 races require a dedicated local database');
  return raw;
}

const describePg = process.env[ENV]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;
if (!process.env[ENV]) {
  it('FR-019 races refuse an ambient database fallback', () => {
    expect(databaseUrl).toThrow(`${ENV} is required`);
  });
}

describePg('FR-019 a removal is not overtaken by a concurrent write', () => {
  const DAY = 86_400_000;
  const saved = { ...process.env };
  const supabase = {
    auth: { admin: { updateUserById: () => Promise.resolve({ error: null }) } },
  } as unknown as SupabaseClient;
  let db: PrismaService;

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    process.env.DATABASE_URL = databaseUrl();
    process.env.PG_POOL_MAX = '5';
    db = new PrismaService();
    await db.$connect();
  });
  afterAll(async () => {
    await db?.$disconnect();
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  async function school() {
    const t = randomUUID();
    const id = randomUUID();
    await db.tenants.create({
      data: {
        id: t,
        name: 'Synthetic',
        type: 'school',
        slug: `t-${t}`,
        country_code: 'KE',
      },
    });
    await db.$executeRaw`
      WITH orgs AS (
        INSERT INTO public.organizations(id, tenant_id, name, type)
        VALUES (${id}::uuid, ${t}::uuid, ${`School ${id}`}, 'school')
        RETURNING id, tenant_id, name)
      INSERT INTO public.schools(tenant_id, organization_id, name)
      SELECT tenant_id, id, name FROM orgs`;
    return { tenant: t, id };
  }
  type School = Awaited<ReturnType<typeof school>>;

  async function person(at: School): Promise<string> {
    const id = randomUUID();
    const email = `${id}@example.test`;
    await db.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await db.public_users.create({
      data: {
        id,
        tenant_id: at.tenant,
        email,
        first_name: 'Synthetic',
        last_name: 'Person',
      },
    });
    await db.profiles.create({
      data: {
        id,
        tenant_id: at.tenant,
        full_name: 'Synthetic Person',
        email,
      },
    });
    return id;
  }

  const role = (user: string, at: School, name: string, schoolWide = true) =>
    db.user_roles.create({
      data: {
        user_id: user,
        tenant_id: at.tenant,
        organization_id: schoolWide ? at.id : null,
        role: name,
      },
    });

  /** A grant row written by a path of its own, on its own connection. */
  async function grant(
    principal: string,
    at: School | null,
    roleName: string | null,
  ): Promise<string> {
    const row = await db.access_grants.create({
      data: {
        tenant_id: at?.tenant ?? null,
        organization_id: at?.id ?? null,
        scope_kind: at ? 'SCHOOL' : 'PLATFORM',
        principal_id: principal,
        role: roleName,
        operations: ['files.read'],
        granted_by: randomUUID(),
        effective_from: new Date(Date.now() - DAY),
        status: 'ACTIVE',
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID(),
      },
      select: { id: true },
    });
    return row.id;
  }

  const open = async (principal: string): Promise<number> => {
    const rows = await db.$queryRaw<Array<{ open: number }>>`
      SELECT count(*)::int AS open FROM public.access_grants g
       WHERE g.principal_id = ${principal}::uuid AND g.status = 'ACTIVE'
         AND (g.effective_to IS NULL OR g.effective_to > now())
         AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
               WHERE r.tenant_id = g.tenant_id AND r.grant_id = g.id)`;
    return rows[0].open;
  };

  /**
   * The real client and transaction. `between` runs once, on another
   * connection, after the removal has read and before it ends the grants.
   */
  function interleaved(between: () => Promise<unknown>): PrismaService {
    let ran = false;
    const wrap = (tx: object) =>
      new Proxy(tx, {
        get(target, property) {
          const value = Reflect.get(target, property) as object;
          if (property !== 'user_roles') return value;
          return new Proxy(value, {
            get(delegate, method) {
              const original = Reflect.get(delegate, method) as (
                ...args: unknown[]
              ) => Promise<unknown>;
              if (method !== 'deleteMany') return original;
              return async (...args: unknown[]) => {
                if (!ran) {
                  ran = true;
                  await between();
                }
                return original.apply(delegate, args);
              };
            },
          });
        },
      });
    return {
      $transaction: (work: (tx: object) => Promise<unknown>, options: object) =>
        db.$transaction((tx) => work(wrap(tx)), {
          ...options,
          timeout: 30_000,
        }),
    } as unknown as PrismaService;
  }

  async function dueExit(user: string, at: School, actor: string) {
    const staffId = randomUUID();
    await db.staff.create({
      data: {
        id: staffId,
        tenant_id: at.tenant,
        organization_id: at.id,
        user_id: user,
        staff_number: staffId.slice(0, 18),
        employee_type: 'teaching',
        designation: 'Teacher',
        gender: 'female',
        phone: '+254700000000',
        hire_date: new Date('2024-01-01'),
      },
    });
    const employment = await db.hr_employments.create({
      data: {
        tenant_id: at.tenant,
        organization_id: at.id,
        staff_id: staffId,
        status: 'active',
        effective_from: new Date('2024-01-01'),
        current_version: 1,
        intent_id: randomUUID(),
        created_by: actor,
      },
    });
    const transition = await db.hr_exit_transitions.create({
      data: {
        tenant_id: at.tenant,
        organization_id: at.id,
        employment_id: employment.id,
        intent_id: randomUUID(),
        effective_at: new Date(Date.now() - 60_000),
        state: 'scheduled',
        reason: 'Resigned',
        actor_id: actor,
      },
    });
    return transition.id;
  }

  /** A school, a leaver with one grant, and an issue of another to them. */
  async function issueRace() {
    const a = await school();
    const user = await person(a);
    await role(user, a, 'teacher');
    await grant(user, a, 'teacher');
    const issuer = await person(a);
    await grant(issuer, a, 'school_administrator');
    const actor = await person(a);
    await role(actor, a, 'admin', false);
    const issue = () =>
      issueRoleGrant(
        db,
        { tenantId: a.tenant, principalId: issuer, impersonated: false },
        {
          intent_id: randomUUID(),
          principal_id: user,
          organization_id: a.id,
          role: 'finance_preparer',
        } as Parameters<typeof issueRoleGrant>[2],
      );
    return { a, user, actor, issue };
  }

  it('a staff exit ends a role grant issued while it runs', async () => {
    const x = await issueRace();
    const transition = await dueExit(x.user, x.a, x.actor);

    await fenceStaffExit(
      interleaved(x.issue),
      supabase,
      x.a.tenant,
      transition,
    );

    expect(await open(x.user)).toBe(0);
  });

  it('a deprovision ends a role grant issued while it runs', async () => {
    const x = await issueRace();

    await deprovisionProfile(
      interleaved(x.issue),
      supabase,
      x.a.tenant,
      x.user,
      x.actor,
    );

    expect(await open(x.user)).toBe(0);
  });

  it('a deprovision ends a grant written for a person who held none', async () => {
    const a = await school();
    const user = await person(a);
    await role(user, a, 'teacher');
    const actor = await person(a);
    await role(actor, a, 'admin', false);

    await deprovisionProfile(
      interleaved(() => grant(user, a, null)),
      supabase,
      a.tenant,
      user,
      actor,
    );

    expect(await open(user)).toBe(0);
  });

  it('an exit and a revoke of the other administrator never leave none', async () => {
    const a = await school();
    const leaving = await person(a);
    await role(leaving, a, 'teacher');
    await grant(leaving, a, 'school_administrator');
    const other = await person(a);
    const otherGrant = await grant(other, a, 'school_administrator');
    const operator = await person(a);
    await grant(operator, null, 'platform_operator');
    const transition = await dueExit(leaving, a, operator);
    // The exit's actor holds a tenant role; the revoke is a platform one.
    await role(operator, a, 'admin', false);

    const outcome = await fenceStaffExit(
      interleaved(() =>
        revokeRoleGrant(
          db,
          {
            tenantId: a.tenant,
            principalId: operator,
            impersonated: false,
          },
          otherGrant,
          { intent_id: randomUUID(), reason: 'race' } as Parameters<
            typeof revokeRoleGrant
          >[3],
        ),
      ),
      supabase,
      a.tenant,
      transition,
    ).catch((error: { code?: string }) => error.code);

    expect(outcome).toBe('ACCESS.GRANT.LAST_ADMINISTRATOR');
    expect(
      await liveSchoolRoleGrants(db, {
        tenantId: a.tenant,
        organizationId: a.id,
        roles: ['school_administrator'],
        now: new Date(),
      }),
    ).toHaveLength(1);
  });
});
