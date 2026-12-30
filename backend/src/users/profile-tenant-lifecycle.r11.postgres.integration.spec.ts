import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { deprovisionProfile } from './users-deprovision.helper';
import { eraseIdentityAccess } from '../gdpr/gdpr-identity-erasure.helper';

const url = process.env.BP_R10_POSTGRES_URL;
function ownedDatabaseUrl(): string {
  if (!url || new URL(url).hostname !== '127.0.0.1') {
    throw new Error(
      'BP_R10_POSTGRES_URL must name the owned loopback database',
    );
  }
  return url;
}
// INV-VERIFY-014: behavioural cases register only against the runner-owned
// database. scripts/run-w2-01a-r10-postgres.mjs floors their count and
// refuses pending cases, so an absent database can never read as a pass. A
// supplied URL that is not the owned loopback database still refuses at load.
if (url) ownedDatabaseUrl();
else {
  describe('R11 PostgreSQL harness admission', () => {
    it('requires the runner-owned loopback database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'BP_R10_POSTGRES_URL must name the owned loopback database',
      );
    });
  });
}
const describePg = url
  ? describe
  : (_name: string, _suite: () => void): void => undefined;
const pool = new Pool({ connectionString: url, max: 3 });
const prisma = new PrismaClient({
  adapter: new PrismaPg(pool, { schema: 'public' }),
});
const db = prisma as PrismaService;
const a = randomUUID();
const b = randomUUID();
const actor = randomUUID();
const orgA = randomUUID();
const orgB = randomUUID();
const reasons = ['deprovision', 'gdpr_erasure'];

async function identity(tenant: string | null = a) {
  const id = randomUUID();
  await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
  await pool.query(
    "INSERT INTO public.profiles(id,tenant_id,full_name,email) VALUES ($1,$2,'Lifecycle subject',$3)",
    [id, tenant, `${id}@example.test`],
  );
  return id;
}
async function membership(id: string, tenant: string) {
  await pool.query(
    "INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES ($1,$2,'teacher')",
    [id, tenant],
  );
}
async function grant(id: string, tenant: string, state: string, kind = 'role') {
  const now = Date.now();
  const row = await prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: kind === 'tenant' ? null : tenant === a ? orgA : orgB,
      scope_kind: kind === 'tenant' ? 'TENANT' : 'SCHOOL',
      principal_id: id,
      role: kind === 'role' ? 'teacher' : null,
      operations: ['identity.context.select'],
      granted_by: actor,
      effective_from: new Date(state === 'future' ? now + 60000 : now - 120000),
      effective_to: state === 'expired' ? new Date(now - 60000) : null,
      status: state === 'REVOKED' ? 'REVOKED' : 'ACTIVE',
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID(),
    },
  });
  if (state === 'revocation')
    await prisma.access_grant_revocations.create({
      data: {
        tenant_id: tenant,
        organization_id: tenant === a ? orgA : orgB,
        grant_id: row.id,
        revoked_by: actor,
        revoked_at: new Date(),
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
      },
    });
}
async function context(id: string) {
  return (
    await pool.query(
      'SELECT tenant_id,status FROM public.profiles WHERE id=$1',
      [id],
    )
  ).rows[0];
}
async function transaction(work: (c: PoolClient) => Promise<void>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SET LOCAL ROLE service_role');
    await work(c);
    await c.query('COMMIT');
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
}
async function declare(c: PoolClient, reason: string) {
  await c.query("SELECT set_config('app.tenant_bind_reason',$1,true)", [
    reason,
  ]);
}
async function move(c: PoolClient, id: string, target: string | null) {
  await c.query('UPDATE public.profiles SET tenant_id=$1 WHERE id=$2', [
    target,
    id,
  ]);
}
async function sessions(id: string) {
  await prisma.user_sessions.createMany({
    data: [a, b].map((tenant_id) => ({
      user_id: id,
      tenant_id,
      session_token: randomUUID(),
      expires_at: new Date(Date.now() + 60000),
    })),
  });
  await prisma.bff_session_principals.create({ data: { user_id: id } });
  await prisma.bff_sessions.createMany({
    data: [a, b].map((tenant_id) => ({
      id: randomUUID(),
      user_id: id,
      tenant_id,
      scope: 'tenant',
      principal_epoch: 0,
      handle_hash: `r11.${randomUUID().replaceAll('-', '')}${'0'.repeat(32)}`,
      credential_envelope: 'offline-test-fixture',
      idle_expires_at: new Date(Date.now() + 60000),
      absolute_expires_at: new Date(Date.now() + 120000),
    })),
  });
}
async function activeSessions(id: string, tenant: string) {
  return prisma.user_sessions.count({
    where: { user_id: id, tenant_id: tenant, is_active: true },
  });
}

async function activeBffSessions(id: string, tenant: string) {
  return prisma.bff_sessions.count({
    where: { user_id: id, tenant_id: tenant, state: 'ACTIVE' },
  });
}

async function eraseWithIndependentObserver(
  id: string,
  tenant: string | null,
  status: string,
) {
  const observer = await pool.connect();
  try {
    const before = (
      await observer.query(
        'SELECT tenant_id,status,full_name FROM public.profiles WHERE id=$1',
        [id],
      )
    ).rows[0];
    const observerPid = (
      await observer.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
    ).rows[0].pid;
    const result = await prisma.$transaction(async (tx) => {
      const [writer] = await tx.$queryRaw<
        Array<{ pid: number }>
      >`SELECT pg_backend_pid() AS pid`;
      expect(writer.pid).not.toBe(observerPid);
      const erased = await eraseIdentityAccess(tx, id, a, 'r12', new Date());
      expect(
        (
          await observer.query(
            'SELECT tenant_id,status,full_name FROM public.profiles WHERE id=$1',
            [id],
          )
        ).rows[0],
      ).toEqual(before);
      return erased;
    });
    expect(
      (
        await observer.query(
          'SELECT tenant_id,status FROM public.profiles WHERE id=$1',
          [id],
        )
      ).rows[0],
    ).toEqual({ tenant_id: tenant, status });
    return result;
  } finally {
    observer.release();
  }
}

describePg(
  'CTO-TENANT-BIND-002 R11 membership-backed lifecycle on PostgreSQL',
  () => {
    beforeAll(async () => {
      await pool.query(
        "INSERT INTO public.tenants(id,name,type,slug,country_code,currency,timezone) VALUES ($1::uuid,'R11 A','school',$1::text,'KE','KES','Africa/Nairobi'),($2::uuid,'R11 B','school',$2::text,'KE','KES','Africa/Nairobi')",
        [a, b],
      );
      await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [actor]);
      await pool.query(
        "WITH orgs AS (INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'A school','school'),($3,$4,'B school','school') RETURNING id,tenant_id,name) INSERT INTO public.schools(tenant_id,organization_id,name) SELECT tenant_id,id,name FROM orgs",
        [orgA, a, orgB, b],
      );
      await pool.query(
        "INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,'R11','Admin')",
        [actor, a, `${actor}@example.test`],
      );
      // Provider-owned schema is not part of the public migration ledger.
      await pool.query(
        'CREATE TABLE IF NOT EXISTS auth.sessions(id uuid PRIMARY KEY, user_id uuid REFERENCES auth.users(id))',
      );
      await pool.query(
        'ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS banned_until timestamptz',
      );
      await pool.query(
        "INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES ($1,$2,'admin')",
        [actor, a],
      );
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await pool.end();
    });

    it.each(reasons)(
      'accepts %s X to Y with prior membership and departure removed before commit',
      async (reason) => {
        const id = await identity();
        await membership(id, a);
        await membership(id, b);
        await transaction(async (c) => {
          await declare(c, reason);
          await move(c, id, b);
          await c.query(
            'DELETE FROM public.user_roles WHERE user_id=$1 AND tenant_id=$2',
            [id, a],
          );
        });
        expect((await context(id)).tenant_id).toBe(b);
        expect(
          await prisma.user_roles.count({
            where: { user_id: id, tenant_id: a },
          }),
        ).toBe(0);
      },
    );
    it.each(reasons)(
      'accepts %s X to NULL only after removing the departed membership',
      async (reason) => {
        const id = await identity();
        await membership(id, a);
        await transaction(async (c) => {
          await declare(c, reason);
          await move(c, id, null);
          await c.query('DELETE FROM public.user_roles WHERE user_id=$1', [id]);
        });
        expect((await context(id)).tenant_id).toBeNull();
      },
    );
    it.each(reasons)(
      'rejects %s Y without a prior active membership, even if inserted later',
      async (reason) => {
        const id = await identity();
        await expect(
          transaction(async (c) => {
            await declare(c, reason);
            await move(c, id, b);
            await c.query(
              "INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES ($1,$2,'teacher')",
              [id, b],
            );
          }),
        ).rejects.toMatchObject({ code: '23514' });
        expect((await context(id)).tenant_id).toBe(a);
        expect(await prisma.user_roles.count({ where: { user_id: id } })).toBe(
          0,
        );
      },
    );
    it.each(
      reasons.flatMap((reason) =>
        [b, null].map((target) => ({ reason, target })),
      ),
    )(
      'rejects $reason departure to $target with an active membership left in X at COMMIT',
      async ({ reason, target }) => {
        const id = await identity();
        await membership(id, a);
        await membership(id, b);
        let updated = false;
        await expect(
          transaction(async (c) => {
            await declare(c, reason);
            await move(c, id, target);
            updated = true;
          }),
        ).rejects.toMatchObject({ code: '23514' });
        expect(updated).toBe(true);
        expect((await context(id)).tenant_id).toBe(a);
      },
    );
    it.each(
      [
        '',
        'unknown',
        'invitation_accept',
        'provisioning_create',
        'tenant_onboarding',
      ].flatMap((reason) => [b, null].map((target) => ({ reason, target }))),
    )(
      'rejects missing/non-lifecycle reason "$reason" for X to $target',
      async ({ reason, target }) => {
        const id = await identity();
        await membership(id, b);
        await expect(
          transaction(async (c) => {
            await declare(c, reason);
            await move(c, id, target);
          }),
        ).rejects.toMatchObject({ code: '23514' });
        expect((await context(id)).tenant_id).toBe(a);
      },
    );
    it.each(reasons)(
      'rejects %s as a NULL first-binding reason',
      async (reason) => {
        const id = await identity(null);
        await membership(id, b);
        await expect(
          transaction(async (c) => {
            await declare(c, reason);
            await move(c, id, b);
          }),
        ).rejects.toMatchObject({ code: '23514' });
        expect((await context(id)).tenant_id).toBeNull();
      },
    );
    it('rejects removing the destination membership before COMMIT', async () => {
      const id = await identity();
      await membership(id, b);
      await expect(
        transaction(async (c) => {
          await declare(c, 'deprovision');
          await move(c, id, b);
          await c.query('DELETE FROM public.user_roles WHERE user_id=$1', [id]);
        }),
      ).rejects.toMatchObject({ code: '23514' });
      expect((await context(id)).tenant_id).toBe(a);
    });
    it.each([false, true])(
      'deprovisions a primary-tenant user; survivor=%s; revocation and context commit together',
      async (survivor) => {
        const id = await identity();
        await membership(id, a);
        if (survivor) await membership(id, b);
        await sessions(id);
        const ban = jest.fn(async () => ({ error: null }));
        const provider = {
          auth: { admin: { updateUserById: ban } },
        } as SupabaseClient;
        await expect(
          deprovisionProfile(db, provider, a, id, actor),
        ).resolves.toEqual({ id, removed: true });
        expect(await context(id)).toMatchObject({
          tenant_id: survivor ? b : null,
          status: survivor ? 'active' : 'archived',
        });
        expect(
          await prisma.user_roles.count({
            where: { user_id: id, tenant_id: a },
          }),
        ).toBe(0);
        expect(await prisma.user_roles.count({ where: { user_id: id } })).toBe(
          survivor ? 1 : 0,
        );
        expect(await activeSessions(id, a)).toBe(0);
        expect(await activeSessions(id, b)).toBe(survivor ? 1 : 0);
        expect(await activeBffSessions(id, a)).toBe(0);
        expect(await activeBffSessions(id, b)).toBe(survivor ? 1 : 0);
        expect(ban).toHaveBeenCalledTimes(survivor ? 0 : 1);
      },
    );
    it.each([false, true])(
      'GDPR erases the departed tenant without breaking survivor=%s',
      async (survivor) => {
        const id = await identity();
        await membership(id, a);
        if (survivor) await membership(id, b);
        await sessions(id);
        const result = await prisma.$transaction((tx) =>
          eraseIdentityAccess(tx, id, a, 'r11-erased', new Date()),
        );
        expect(result).toMatchObject({
          rolesRevoked: 1,
          sessionsRevoked: 1,
          globallyDisabled: !survivor,
        });
        expect(await context(id)).toMatchObject({
          tenant_id: survivor ? b : null,
          status: survivor ? 'active' : 'disabled',
        });
        expect(
          await prisma.user_roles.count({
            where: { user_id: id, tenant_id: a },
          }),
        ).toBe(0);
        expect(await activeSessions(id, a)).toBe(0);
        expect(await activeSessions(id, b)).toBe(survivor ? 1 : 0);
        expect(await activeBffSessions(id, a)).toBe(0);
        expect(await activeBffSessions(id, b)).toBe(survivor ? 1 : 0);
        if (!survivor) {
          expect(
            (await prisma.profiles.findUniqueOrThrow({ where: { id } }))
              .full_name,
          ).toBe('ERASED_r11-erased');
          expect(
            (
              await prisma.auth_users.findUniqueOrThrow({
                where: { id },
                select: { banned_until: true },
              })
            ).banned_until,
          ).not.toBeNull();
        }
      },
    );

    it.each(['ACTIVE', 'REVOKED', 'future', 'expired', 'revocation'])(
      'R12 GDPR preserves only an active canonical survivor: %s',
      async (state) => {
        const id = await identity();
        await membership(id, a);
        await grant(id, b, state);
        await sessions(id);
        await pool.query(
          'INSERT INTO auth.sessions(id,user_id) VALUES ($1,$2)',
          [randomUUID(), id],
        );
        const survives = state === 'ACTIVE';
        const result = await eraseWithIndependentObserver(
          id,
          survives ? b : null,
          survives ? 'active' : 'disabled',
        );
        expect(result.globallyDisabled).toBe(!survives);
        expect(
          await prisma.profiles.findUniqueOrThrow({ where: { id } }),
        ).toMatchObject({
          tenant_id: survives ? b : null,
          full_name: survives ? 'Lifecycle subject' : 'ERASED_r12',
          status: survives ? 'active' : 'disabled',
        });
        expect(
          (
            await pool.query(
              'SELECT banned_until FROM auth.users WHERE id=$1',
              [id],
            )
          ).rows[0].banned_until === null,
        ).toBe(survives);
        expect(await activeSessions(id, a)).toBe(0);
        expect(await activeBffSessions(id, a)).toBe(0);
        expect(await activeSessions(id, b)).toBe(survives ? 1 : 0);
        expect(await activeBffSessions(id, b)).toBe(survives ? 1 : 0);
        expect(
          (
            await pool.query(
              'SELECT count(*)::int AS n FROM auth.sessions WHERE user_id=$1',
              [id],
            )
          ).rows[0].n,
        ).toBe(survives ? 1 : 0);
      },
    );
    it('R12 GDPR ends canonical departed memberships before moving to a survivor', async () => {
      const id = await identity();
      await membership(id, a);
      await grant(id, a, 'ACTIVE');
      await grant(id, a, 'future');
      await grant(id, b, 'ACTIVE');
      const result = await prisma.$transaction((tx) =>
        eraseIdentityAccess(tx, id, a, 'r12', new Date(), actor),
      );
      expect(result.globallyDisabled).toBe(false);
      expect((await context(id)).tenant_id).toBe(b);
      expect(
        await prisma.access_grant_revocations.count({
          where: {
            tenant_id: a,
            grant_id: {
              in: (
                await prisma.access_grants.findMany({
                  where: { tenant_id: a, principal_id: id },
                })
              ).map((g) => g.id),
            },
          },
        }),
      ).toBe(2);
    });
    it('R12 GDPR preserves the current B context instead of an earlier surviving C role', async () => {
      const id = await identity(b);
      await pool.query(
        'UPDATE public.profiles SET organization_id=$1,school_id=$1 WHERE id=$2',
        [orgB, id],
      );
      const c = randomUUID();
      await pool.query(
        "INSERT INTO public.tenants(id,name,type,slug,country_code,currency,timezone) VALUES ($1::uuid,'R12 C','school',$1::text,'KE','KES','Africa/Nairobi')",
        [c],
      );
      await membership(id, a);
      await membership(id, b);
      await prisma.user_roles.create({
        data: {
          id: '00000000-0000-4000-8000-000000000012',
          user_id: id,
          tenant_id: c,
          role: 'student',
        },
      });
      await sessions(id);
      const result = await eraseWithIndependentObserver(id, b, 'active');
      expect(result.globallyDisabled).toBe(false);
      expect((await context(id)).tenant_id).toBe(b);
      expect(
        await prisma.profiles.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({ organization_id: orgB, school_id: orgB });
      expect(
        await prisma.user_roles.count({ where: { user_id: id, tenant_id: a } }),
      ).toBe(0);
      expect(await activeSessions(id, a)).toBe(0);
      expect(await activeSessions(id, b)).toBe(1);
      expect(await activeBffSessions(id, b)).toBe(1);
    });
    it('R12 GDPR leaves a tenantless legacy survivor tenantless without inventing a first-binding reason', async () => {
      const id = await identity(null);
      await membership(id, a);
      await membership(id, b);
      await sessions(id);
      const result = await eraseWithIndependentObserver(id, null, 'active');
      expect(result.globallyDisabled).toBe(false);
      expect(await context(id)).toMatchObject({
        tenant_id: null,
        status: 'active',
      });
      expect(
        await prisma.user_roles.count({ where: { user_id: id, tenant_id: a } }),
      ).toBe(0);
      expect(await activeSessions(id, a)).toBe(0);
      expect(await activeSessions(id, b)).toBe(1);
      expect(await activeBffSessions(id, b)).toBe(1);
    });

    it.each(['school', 'tenant'])(
      'R12 GDPR ends unlabelled %s grants with retained versioned events',
      async (kind) => {
        const id = await identity();
        await membership(id, a);
        await grant(id, a, 'ACTIVE', kind);
        await grant(id, a, 'future', kind);
        await membership(id, b);
        await prisma.$transaction((tx) =>
          eraseIdentityAccess(tx, id, a, 'r12', new Date(), actor),
        );
        expect((await context(id)).tenant_id).toBe(b);
        const grants = await prisma.access_grants.findMany({
          where: { tenant_id: a, principal_id: id },
        });
        expect(grants).toHaveLength(2);
        for (const row of grants) {
          expect(row).toMatchObject({ status: 'REVOKED', version: 2 });
          expect(
            await prisma.access_grant_events.findFirst({
              where: { tenant_id: a, grant_id: row.id },
            }),
          ).toMatchObject({
            kind: 'REVOKED',
            actor_id: actor,
            from_version: 1,
            to_version: 2,
          });
        }
      },
    );
    it('R12 canonical erasure without an actor rolls back instead of inventing attribution', async () => {
      const id = await identity();
      await membership(id, a);
      await grant(id, a, 'ACTIVE');
      await expect(
        prisma.$transaction((tx) =>
          eraseIdentityAccess(tx, id, a, 'r12', new Date()),
        ),
      ).rejects.toThrow('Canonical erasure requires an authorized actor');
      expect((await context(id)).tenant_id).toBe(a);
      expect(
        await prisma.user_roles.count({ where: { tenant_id: a, user_id: id } }),
      ).toBe(1);
      expect(
        await prisma.access_grant_revocations.count({
          where: {
            tenant_id: a,
            grant_id: {
              in: (
                await prisma.access_grants.findMany({
                  where: { tenant_id: a, principal_id: id },
                })
              ).map((g) => g.id),
            },
          },
        }),
      ).toBe(0);
    });

    it('R12 canonical erasure exhausts pages and replay does not duplicate retained history', async () => {
      const id = await identity();
      await membership(id, a);
      await membership(id, b);
      await grant(id, a, 'ACTIVE');
      const template = await prisma.access_grants.findFirstOrThrow({
        where: { tenant_id: a, principal_id: id },
      });
      await prisma.access_grants.createMany({
        data: Array.from({ length: 101 }, () => ({
          ...template,
          id: randomUUID(),
          intent_id: randomUUID(),
          grant_key: randomUUID(),
        })),
      });
      for (let attempt = 0; attempt < 2; attempt++) {
        await prisma.$transaction((tx) =>
          eraseIdentityAccess(tx, id, a, 'r12', new Date(), actor),
        );
        expect((await context(id)).tenant_id).toBe(b);
        const ids = (
          await prisma.access_grants.findMany({
            where: { tenant_id: a, principal_id: id },
          })
        ).map((g) => g.id);
        expect(ids).toHaveLength(102);
        expect(
          await prisma.access_grant_revocations.count({
            where: { tenant_id: a, grant_id: { in: ids } },
          }),
        ).toBe(102);
        expect(
          await prisma.access_grant_events.count({
            where: { tenant_id: a, grant_id: { in: ids }, kind: 'REVOKED' },
          }),
        ).toBe(102);
      }
    });

    it.each(['ACTIVE', 'REVOKED', 'future', 'expired', 'revocation'])(
      'destination capability grant must actually be active: %s',
      async (state) => {
        const id = await identity();
        await grant(id, b, state);
        const transition = transaction(async (c) => {
          await declare(c, 'deprovision');
          await move(c, id, b);
        });
        const outcome: unknown = await transition.then(
          () => 'moved',
          (error: unknown) => error,
        );
        expect(outcome).toEqual(
          state === 'ACTIVE'
            ? 'moved'
            : expect.objectContaining({ code: '23514' }),
        );
        expect((await context(id)).tenant_id).toBe(state === 'ACTIVE' ? b : a);
      },
    );
    it('refuses departure while a capability grant still authorizes the departed tenant', async () => {
      const id = await identity();
      await grant(id, a, 'ACTIVE');
      await membership(id, b);
      await expect(
        transaction(async (c) => {
          await declare(c, 'gdpr_erasure');
          await move(c, id, b);
        }),
      ).rejects.toMatchObject({ code: '23514' });
      expect((await context(id)).tenant_id).toBe(a);
    });
    it('does not accept a destination membership created in the same SQL statement', async () => {
      const id = await identity();
      await expect(
        transaction(async (c) => {
          await declare(c, 'deprovision');
          await c.query(
            "WITH joined AS (INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES ($1,$2,'teacher') RETURNING user_id) UPDATE public.profiles SET tenant_id=$2 WHERE id IN (SELECT user_id FROM joined)",
            [id, b],
          );
        }),
      ).rejects.toMatchObject({ code: '23514' });
      expect((await context(id)).tenant_id).toBe(a);
    });
    it('serializes a concurrent departed-tenant membership insertion behind the transition', async () => {
      const id = await identity();
      await membership(id, b);
      await transaction(async (c) => {
        await declare(c, 'deprovision');
        await move(c, id, b);
        const concurrent = await pool.connect();
        try {
          await concurrent.query('BEGIN');
          await concurrent.query("SET LOCAL lock_timeout='200ms'");
          await expect(
            concurrent.query(
              "INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES ($1,$2,'teacher')",
              [id, a],
            ),
          ).rejects.toMatchObject({ code: '55P03' });
        } finally {
          await concurrent.query('ROLLBACK');
          concurrent.release();
        }
      });
      expect((await context(id)).tenant_id).toBe(b);
      expect(
        await prisma.user_roles.count({ where: { user_id: id, tenant_id: a } }),
      ).toBe(0);
    });
    it('ends departed-tenant sessions for a school-scoped removal with only a foreign survivor', async () => {
      const id = await identity();
      const schoolActor = await identity();
      await prisma.public_users.create({
        data: {
          id: schoolActor,
          tenant_id: a,
          email: `${schoolActor}@example.test`,
          first_name: 'School',
          last_name: 'Admin',
        },
      });
      await prisma.user_roles.createMany({
        data: [
          {
            user_id: schoolActor,
            tenant_id: a,
            organization_id: orgA,
            role: 'admin',
          },
          { user_id: id, tenant_id: a, organization_id: orgA, role: 'teacher' },
          { user_id: id, tenant_id: b, organization_id: orgB, role: 'teacher' },
        ],
      });
      await sessions(id);
      const provider = {
        auth: { admin: { updateUserById: jest.fn() } },
      } as SupabaseClient;
      await expect(
        deprovisionProfile(db, provider, a, id, schoolActor),
      ).resolves.toEqual({ id, removed: true });
      expect((await context(id)).tenant_id).toBe(b);
      expect(await activeSessions(id, a)).toBe(0);
      expect(await activeBffSessions(id, a)).toBe(0);
      expect(await activeSessions(id, b)).toBe(1);
      expect(await activeBffSessions(id, b)).toBe(1);
    });
    it('retains the current tenant when school removal leaves a sibling-school membership', async () => {
      const id = await identity();
      const schoolActor = await identity();
      const sibling = randomUUID();
      await pool.query(
        "WITH org AS (INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Sibling','school') RETURNING id) INSERT INTO public.schools(tenant_id,organization_id,name) SELECT $2,id,'Sibling' FROM org",
        [sibling, a],
      );
      await prisma.public_users.create({
        data: {
          id: schoolActor,
          tenant_id: a,
          email: `${schoolActor}@example.test`,
          first_name: 'School',
          last_name: 'Admin',
        },
      });
      await prisma.user_roles.createMany({
        data: [
          {
            user_id: schoolActor,
            tenant_id: a,
            organization_id: orgA,
            role: 'admin',
          },
          {
            id: '00000000-0000-4000-8000-000000000001',
            user_id: id,
            tenant_id: b,
            organization_id: orgB,
            role: 'teacher',
          },
          { user_id: id, tenant_id: a, organization_id: orgA, role: 'teacher' },
          {
            user_id: id,
            tenant_id: a,
            organization_id: sibling,
            role: 'student',
          },
        ],
      });
      await sessions(id);
      const provider = {
        auth: { admin: { updateUserById: jest.fn() } },
      } as SupabaseClient;
      await expect(
        deprovisionProfile(db, provider, a, id, schoolActor),
      ).resolves.toEqual({ id, removed: true });
      expect((await context(id)).tenant_id).toBe(a);
      expect(
        await prisma.user_roles.count({
          where: { user_id: id, tenant_id: a, organization_id: orgA },
        }),
      ).toBe(0);
      expect(
        await prisma.user_roles.count({
          where: { user_id: id, tenant_id: a, organization_id: sibling },
        }),
      ).toBe(1);
      expect(await activeSessions(id, a)).toBe(1);
      expect(await activeBffSessions(id, a)).toBe(1);
    });
  },
);
