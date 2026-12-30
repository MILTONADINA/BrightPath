import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { bootstrapFirstPlatformOperator } from './platform-operator-bootstrap.helper';
import { issuePlatformGrant } from './platform-grant-issue.helper';
import type { PlatformGrantRoot } from './platform-grant-revoke.helper';
import {
  issueReleaseOwnerGrant,
  releaseOwnerGrantData,
} from './release-owner-grant.helper';
import { NOW, OPERATOR, STAFF, TENANT_A } from './role-grants.spec-helper';

// A fresh release-owner intent. Reusing STAFF would collide with the seeded
// operator grant's intent_id, and the replay check would refuse before the lock.
const RELEASE_OWNER_INTENT = '12400000-0000-4000-8000-000000000124';

// Same runner-owned database as the adjacent release-authority PostgreSQL proof,
// but a separate, sequential invocation: this fixture owns its schema reset.
const ENV = 'BP_RELEASE_OWNER_POSTGRES_URL';
function databaseUrl(): string {
  const raw = process.env[ENV];
  if (!raw) throw new Error(`${ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !/^brightpath_release_owner_[a-z0-9_]+$/.test(url.pathname.slice(1))
  )
    throw new Error(
      'SEC-124 requires the dedicated local runner-owned database',
    );
  return raw;
}

const describePg = process.env[ENV]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;
if (!process.env[ENV]) {
  it('SEC-124 PostgreSQL admission refuses an ambient database fallback', () => {
    expect(databaseUrl).toThrow(`${ENV} is required`);
  });
}

describePg('SEC-124 real PostgreSQL profile binding interleavings', () => {
  let pool: Pool;
  let prisma: PrismaClient;
  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl(), max: 3 });
    await pool.query(
      'DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS auth CASCADE; CREATE SCHEMA public',
    );
    await pool.query(
      readFileSync(
        join(
          __dirname,
          '../../release-authority/testing/release-control-runtime.pglite.sql',
        ),
        'utf8',
      ),
    );
    const migrations = process.env.MIGRATIONS_DIR;
    if (!migrations) throw new Error('MIGRATIONS_DIR is required');
    await pool.query(
      readFileSync(
        join(migrations, '20261118120000_30_platform_grant_revocations.sql'),
        'utf8',
      ),
    );
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl(), max: 2 }),
      transactionOptions: { timeout: 15000 },
    });
    // Test-only scheduling barrier, not a security guard: pause the production
    // writer AFTER eligibility/mirror reads and BEFORE the grant can commit.
    await pool.query(`CREATE FUNCTION public.sec124_pause() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_advisory_xact_lock(124); RETURN NEW; END $$;
      CREATE TRIGGER sec124_pause BEFORE INSERT ON public.access_grants
      FOR EACH ROW EXECUTE FUNCTION public.sec124_pause()`);
  });
  afterAll(async () => {
    await prisma?.$disconnect();
    await pool?.end();
  });
  beforeEach(async () => {
    await pool.query(
      'TRUNCATE public.platform_grant_revocations, public.access_grants, public.control_plane_audit_facts, public.users, public.profiles CASCADE',
    );
    await pool.query(
      `INSERT INTO public.profiles (id, status, email) VALUES ($1, 'active', 'target@example.test'), ($2, 'active', 'operator@example.test')`,
      [STAFF, OPERATOR],
    );
  });

  async function seed(mode: string) {
    if (mode === 'bootstrap') return;
    await pool.query(
      `INSERT INTO public.access_grants (principal_id, tenant_id, scope_kind, role, operations, effective_from, status, granted_by, intent_id, request_digest, grant_key)
      VALUES ($1, NULL, 'PLATFORM', 'platform_operator', '{}', $2, 'ACTIVE', $3, $1, 'seed', 'seed')`,
      [OPERATOR, new Date(NOW.getTime() - 1000), STAFF],
    );
    if (mode === 'release-owner') {
      await pool.query(
        `INSERT INTO public.access_grants (principal_id, tenant_id, scope_kind, role, operations, effective_from, status, granted_by, intent_id, request_digest, grant_key)
        VALUES ($1, NULL, 'PLATFORM', 'platform_operator', '{}', $2, 'ACTIVE', $3, $1, 'seed', 'seed-target')`,
        [STAFF, new Date(NOW.getTime() - 1000), OPERATOR],
      );
      await prisma.access_grants.create({
        data: releaseOwnerGrantData({
          principalId: OPERATOR,
          grantedBy: STAFF,
          intentId: TENANT_A,
          digest: 'seed',
          now: NOW,
        }),
      });
    }
  }

  async function waitBlocked(pid: number) {
    for (let i = 0; i < 200; i += 1) {
      const result = await pool.query<{ blocked: boolean }>(
        'SELECT cardinality(pg_blocking_pids($1)) > 0 AS blocked',
        [pid],
      );
      if (result.rows[0].blocked) return;
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
    }
    throw new Error('expected profile row-lock contention');
  }

  for (const mode of ['issuance', 'bootstrap', 'release-owner']) {
    function run(client: PlatformGrantRoot) {
      if (mode === 'bootstrap')
        return bootstrapFirstPlatformOperator(client, {
          principalId: STAFF,
          reason: 'first',
          now: NOW,
        });
      if (mode === 'release-owner')
        return issueReleaseOwnerGrant(
          client,
          {
            issuerId: OPERATOR,
            principalId: STAFF,
            reason: 'recovery',
            intentId: RELEASE_OWNER_INTENT,
            now: NOW,
          },
          () => Promise.resolve(true),
        );
      return issuePlatformGrant(
        client,
        { principalId: OPERATOR, impersonated: false, aal2: true },
        { principal_id: STAFF, intent_id: STAFF, reason: 'recovery' },
        NOW,
      );
    }
    it(`${mode}: empty lock refuses even when a concurrent insert becomes visible`, async () => {
      await seed(mode);
      await pool.query('DELETE FROM public.profiles WHERE id=$1', [STAFF]);
      const before = await prisma.access_grants.count();
      let inserted = false;
      let eligibilityReads = 0;
      // Schedule a real second-connection commit after the empty SELECT,
      // before production receives its result. No row/result is fabricated.
      const client = prisma.$extends({
        query: {
          async $queryRaw({ args, query }) {
            const rows: unknown = await query(args);
            if (
              'sql' in args &&
              args.sql.includes('public.profiles') &&
              args.sql.includes('FOR UPDATE')
            ) {
              expect(rows).toEqual([]);
              await pool.query(
                `INSERT INTO public.profiles (id, status, email) VALUES ($1, 'active', 'target@example.test')`,
                [STAFF],
              );
              inserted = true;
            }
            return rows;
          },
          profiles: {
            findUnique({ args, query }) {
              eligibilityReads += 1;
              return query(args);
            },
          },
        },
      });
      if (mode === 'issuance')
        await expect(run(client)).rejects.toMatchObject({
          code: 'ACCESS.GRANT.NOT_FOUND',
        });
      else
        await expect(run(client)).resolves.toEqual({
          ok: false,
          reason:
            mode === 'bootstrap'
              ? 'PRINCIPAL_NOT_FOUND'
              : 'PRINCIPAL_NOT_OPERATOR',
        });
      expect(inserted).toBe(true);
      expect(eligibilityReads).toBe(0);
      // The schema is the reduced release-control fixture, not the migrated
      // database, so read only the columns that fixture creates.
      expect(
        await prisma.profiles.findFirst({
          where: { id: STAFF },
          select: {
            id: true,
            tenant_id: true,
            status: true,
            archived_at: true,
          },
        }),
      ).toMatchObject({
        id: STAFF,
        tenant_id: null,
        status: 'active',
        archived_at: null,
      });
      expect(await prisma.access_grants.count()).toBe(before);
      expect(await prisma.public_users.count()).toBe(0);
      expect(await prisma.control_plane_audit_facts.count()).toBe(0);
    }, 15000);

    it(`${mode}: first binding wins, grant waits then refuses with zero writes`, async () => {
      await seed(mode);
      const before = await prisma.access_grants.count();
      const binder = await pool.connect();
      let grantingPid = 0;
      await binder.query('BEGIN');
      await binder.query(
        'UPDATE public.profiles SET tenant_id=$1 WHERE id=$2',
        [TENANT_A, STAFF],
      );
      // Use pg_stat_activity to observe the actual FOR UPDATE waiter, not a timer.
      const result = run(prisma).then(
        (value) => ({ value }),
        (error: Error) => ({ error }),
      );
      try {
        for (let i = 0; i < 200; i += 1) {
          const active = await pool.query<{ pid: number }>(
            `SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE 'SELECT id FROM public.profiles%FOR UPDATE%'`,
          );
          if (active.rows.length) {
            grantingPid = active.rows[0].pid;
            break;
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 10));
        }
        expect(grantingPid).not.toBe(0);
        await waitBlocked(grantingPid);
      } finally {
        await binder.query('COMMIT');
        binder.release();
      }
      const outcome = await result;
      if (mode === 'issuance')
        expect(outcome).toMatchObject({
          error: { code: 'ACCESS.GRANT.NOT_FOUND' },
        });
      else
        expect(outcome).toMatchObject({
          value: {
            ok: false,
            reason:
              mode === 'bootstrap'
                ? 'INVALID_PRINCIPAL'
                : 'PRINCIPAL_NOT_OPERATOR',
          },
        });
      expect(await prisma.access_grants.count()).toBe(before);
      expect(await prisma.public_users.count()).toBe(0);
      expect(await prisma.control_plane_audit_facts.count()).toBe(0);
    }, 15000);

    it(`${mode}: grant locks first, binding cannot commit between eligibility and grant commit`, async () => {
      await seed(mode);
      const barrier = await pool.connect();
      await barrier.query('SELECT pg_advisory_lock(124)');
      const result = run(prisma);
      const binder = await pool.connect();
      let update: Promise<unknown> | undefined;
      try {
        let paused = false;
        for (let i = 0; i < 200; i += 1) {
          const waiting = await pool.query<{ paused: boolean }>(`SELECT EXISTS (
            SELECT 1 FROM pg_locks WHERE locktype='advisory' AND NOT granted
            AND classid=0 AND objid=124
            AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
          ) AS paused`);
          if (waiting.rows[0].paused) {
            paused = true;
            break;
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 10));
        }
        expect(paused).toBe(true);
        const pid = await binder.query<{ pid: number }>(
          'SELECT pg_backend_pid() AS pid',
        );
        update = binder.query(
          'UPDATE public.profiles SET tenant_id=$1 WHERE id=$2',
          [TENANT_A, STAFF],
        );
        await waitBlocked(pid.rows[0].pid);
      } finally {
        await barrier.query('SELECT pg_advisory_unlock(124)');
        await Promise.allSettled([result, update]);
        barrier.release();
        binder.release();
      }
      expect(await result).toMatchObject(
        mode === 'issuance' ? { principal_id: STAFF } : { ok: true },
      );
      expect(
        await prisma.access_grants.count({
          where: { principal_id: STAFF, scope_kind: 'PLATFORM' },
        }),
      ).toBe(mode === 'issuance' ? 1 : 2);
    }, 15000);
  }
});
