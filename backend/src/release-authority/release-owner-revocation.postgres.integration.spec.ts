/**
 * ADR-007 Amendment 4 rulings R1 and R2 (CTO-RELEASE-CONTROL-RUNTIME-002)
 * against REAL PostgreSQL with truly concurrent transactions on separate
 * connections:
 *   - two release owners revoking each other at the same moment: exactly one
 *     revocation commits and one release owner remains (platform-grant
 *     advisory lock in the helper, and the same lock plus the revoker check
 *     in the database guard);
 *   - two control operations racing for one bound step-up: exactly one
 *     spends it.
 * The schema is the modelled identity tables
 * (testing/release-control-runtime.pglite.sql) plus the repository's own
 * migrations for session_elevations, the release-owner role and the
 * platform-grant revocation guard, applied to a runner-owned local database.
 *
 * Pattern: src/common/natural-key-lock.postgres.integration.spec.ts. Without
 * BP_RELEASE_OWNER_POSTGRES_URL only the harness-admission case registers,
 * so a skipped battery can never read as a pass.
 *
 * INV-VERIFY-097: the migration root is the runner-supplied MIGRATIONS_DIR —
 * supabase/migrations is outside backend/ and the canonical mount does not
 * carry it, so the suite takes its path from the host gate that owns the
 * database and fails loudly when that input is unset.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import {
  releaseOwnerActBinding,
  releaseOwnerGrantData,
  revokeReleaseOwnerGrant,
} from '../auth/role-grants/release-owner-grant.helper';
import { liveReleaseOwnerGrantRead } from '../auth/role-grants/role-grant.resolver';
import { consumeReleaseControlElevation } from '../auth/web-credentials/release-control-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';

const URL_ENV = 'BP_RELEASE_OWNER_POSTGRES_URL';
function ownedDatabaseUrl(): string {
  const raw = process.env[URL_ENV];
  if (!raw) throw new Error(`${URL_ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_release_owner_[a-z0-9_]+$/.test(url.pathname.slice(1))
  )
    throw new Error(
      'The release-owner proof requires its dedicated local database',
    );
  return raw;
}

// INV-VERIFY-097: supabase/migrations is outside backend/. The runner that owns
// the disposable database supplies its absolute path; an unset input fails
// loudly rather than falling back to a mount-relative guess.
const MIGRATIONS_ENV = 'MIGRATIONS_DIR';
function migrationsDir(): string {
  const dir = process.env[MIGRATIONS_ENV];
  if (!dir) {
    throw new Error(
      `${MIGRATIONS_ENV} is required for the release-owner revocation proof`,
    );
  }
  return dir;
}

if (!process.env[URL_ENV]) {
  describe('release-owner PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(`${URL_ENV} is required`);
    });
    it('requires the runner-supplied migrations path, without a mount-relative fallback (INV-VERIFY-097)', () => {
      const saved = process.env[MIGRATIONS_ENV];
      delete process.env[MIGRATIONS_ENV];
      try {
        expect(migrationsDir).toThrow(`${MIGRATIONS_ENV} is required`);
      } finally {
        if (saved !== undefined) process.env[MIGRATIONS_ENV] = saved;
      }
    });
  });
}

const describePg = process.env[URL_ENV]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

const SCHEMA = [
  '20261110124409_42_session_elevations',
  '20261120150000_42_session_elevations_platform_scope',
  '20261209042939_bff_session_authority_snapshot',
  '20261209110000_42_session_elevations_release_control_purpose',
  '20261209110200_42_session_elevations_release_control_binding',
  '20261209110100_30_access_grants_release_owner_role',
  '20261118120000_30_platform_grant_revocations',
  '20261209110300_30_release_owner_grant_revocation',
  // SEC-061 / INV-SEC-235: consumed refresh receipts extend bff_sessions.
  '20261213080000_sec061_refresh_family',
];
const NIL = '00000000-0000-0000-0000-000000000000';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const LOCK = `SELECT pg_advisory_lock(hashtextextended('access-role-grants:platform', 0))`;
const UNLOCK = `SELECT pg_advisory_unlock(hashtextextended('access-role-grants:platform', 0))`;

describePg(
  'release ownership and the bound step-up against real PostgreSQL',
  () => {
    let pool: Pool;
    const clients: PrismaClient[] = [];
    const now = new Date();

    beforeAll(async () => {
      // The pg driver adapter writes timestamps as UTC: the database clock is
      // UTC too (as in the PGlite harness), or now() reads hours off.
      const setup = new Pool({ connectionString: ownedDatabaseUrl(), max: 1 });
      await setup.query(
        `DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$`,
      );
      await setup.end();
      pool = new Pool({ connectionString: ownedDatabaseUrl(), max: 8 });
      await pool.query(`DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS auth CASCADE;
      CREATE SCHEMA public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
      END $$;
      CREATE TABLE public.tenants (id uuid PRIMARY KEY);`);
      await pool.query(
        readFileSync(
          join(__dirname, 'testing', 'release-control-runtime.pglite.sql'),
          'utf8',
        ),
      );
      for (const name of SCHEMA)
        await pool.query(
          readFileSync(join(migrationsDir(), `${name}.sql`), 'utf8'),
        );
      for (let i = 0; i < 3; i += 1)
        clients.push(
          new PrismaClient({
            adapter: new PrismaPg(
              new Pool({ connectionString: ownedDatabaseUrl(), max: 2 }),
              { schema: 'public', disposeExternalPool: true },
            ),
          }),
        );
    });

    afterAll(async () => {
      for (const c of clients) await c.$disconnect();
      await pool?.end();
    });

    async function waitForAdvisoryWaiters(n: number) {
      for (let i = 0; i < 200; i += 1) {
        const { rows } = await pool.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted
           AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`,
        );
        if (Number(rows[0].n) >= n) return;
        await sleep(10);
      }
      throw new Error(`expected ${n} advisory waiter(s)`);
    }

    async function owner(): Promise<{
      id: string;
      sid: string;
      grant: string;
    }> {
      const id = randomUUID();
      const sid = randomUUID();
      await pool.query(
        `INSERT INTO auth.users (id) VALUES ($1);
       INSERT INTO public.profiles (id, status) VALUES ($1, 'active');`.replace(
          /\$1/g,
          `'${id}'`,
        ),
      );
      const at = new Date(now.getTime() - 3_600_000);
      const c = clients[0];
      await c.bff_session_principals.create({
        data: { user_id: id, epoch: 0 },
      });
      await c.bff_sessions.create({
        data: {
          id: sid,
          user_id: id,
          scope: 'identity',
          tenant_id: null,
          principal_epoch: 0,
          handle_hash: `handle-${sid}`,
          generation: 1,
          state: 'ACTIVE',
          idle_expires_at: new Date(now.getTime() + 3_600_000),
          absolute_expires_at: new Date(now.getTime() + 3_600_000),
        },
      });
      await c.mfa_factor_bindings.create({
        data: {
          user_id: id,
          provider_factor_id: 'pf',
          status: 'ACTIVE',
          factor_version: 1,
          enrolment_session_id: sid,
          enrolment_generation: 1,
          enrolment_handle_digest: `handle-${sid}`,
          pending_expires_at: now,
          activated_at: at,
        },
      });
      await c.access_grants.create({
        data: {
          tenant_id: null,
          scope_kind: 'PLATFORM',
          organization_id: null,
          principal_id: id,
          role: 'platform_operator',
          operations: ['platform.tenant.provision'],
          mfa_condition: 'REQUIRED',
          effective_from: at,
          status: 'ACTIVE',
          granted_by: NIL,
          intent_id: randomUUID(),
          request_digest: 'x'.repeat(64),
          grant_key: 'k'.repeat(64),
        },
      });
      const grant = await c.access_grants.create({
        data: releaseOwnerGrantData({
          principalId: id,
          grantedBy: NIL,
          intentId: randomUUID(),
          digest: 'o'.repeat(64),
          now: at,
        }),
        select: { id: true },
      });
      return { id, sid, grant: grant.id };
    }

    async function bindStepUp(
      who: { id: string; sid: string },
      binding: { idempotencyKey: string; evidenceDigest: string },
    ) {
      await new SessionElevationStore(clients[0]).grant(
        {
          tenantId: null,
          userId: who.id,
          sessionId: who.sid,
          sessionGeneration: 1,
        },
        'PLATFORM_RELEASE_CONTROL',
        { id: 'pf', version: 1 },
        'PASSWORD_TOTP',
        now.getTime(),
        binding,
      );
    }

    it('two release owners revoking each other concurrently: exactly one succeeds, one owner remains', async () => {
      const a = await owner();
      const b = await owner();
      const intents = [randomUUID(), randomUUID()];
      const acts = [
        { revoker: a, grant: b.grant, intentId: intents[0] },
        { revoker: b, grant: a.grant, intentId: intents[1] },
      ];
      for (const act of acts)
        await bindStepUp(
          act.revoker,
          releaseOwnerActBinding('revoke', {
            actorId: act.revoker.id,
            subject: act.grant,
            reason: 'race',
            intentId: act.intentId,
          }),
        );
      // Hold the platform-grant lock so both revocations queue on it, then
      // release them together.
      const holder = await pool.connect();
      await holder.query(LOCK);
      const runs = acts.map((act, i) =>
        revokeReleaseOwnerGrant(
          clients[i + 1],
          {
            revokerId: act.revoker.id,
            grantId: act.grant,
            reason: 'race',
            intentId: act.intentId,
            now,
          },
          (tx, binding) =>
            consumeReleaseControlElevation(
              tx,
              {
                userId: act.revoker.id,
                sessionId: act.revoker.sid,
                ...binding,
              },
              now,
            ),
        ),
      );
      try {
        await waitForAdvisoryWaiters(2);
      } finally {
        await holder.query(UNLOCK);
        holder.release();
      }
      const results = await Promise.all(runs);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      // The winner's revocation also ended the loser's release-control
      // step-ups in its transaction, so the loser cannot even spend its own.
      expect(results.filter((r) => !r.ok)).toEqual([
        { ok: false, reason: 'STEP_UP_REQUIRED' },
      ]);
      const live = await Promise.all(
        [a, b].map(
          async (o) =>
            (
              await liveReleaseOwnerGrantRead(clients[0], {
                principalId: o.id,
                now,
              })
            ).rows.length,
        ),
      );
      expect(live.sort()).toEqual([0, 1]);
    });

    it('the database guard alone serializes two direct revocations of the last two owners', async () => {
      const a = await owner();
      const b = await owner();
      const insert = (grant: string, by: string) =>
        pool.query(
          `INSERT INTO public.platform_grant_revocations (grant_id, revoked_by, revoked_at, intent_id, request_digest)
         VALUES ($1, $2, now(), gen_random_uuid(), $3)`,
          [grant, by, 'r'.repeat(64)],
        );
      const holder = await pool.connect();
      await holder.query(LOCK);
      const runs = [insert(b.grant, a.id), insert(a.grant, b.id)].map((p) =>
        p.then(
          () => 'ok',
          (e: Error) => e.message,
        ),
      );
      try {
        await waitForAdvisoryWaiters(2);
      } finally {
        await holder.query(UNLOCK);
        holder.release();
      }
      const results = await Promise.all(runs);
      expect(results).toContain('ok');
      expect(results.filter((r) => r === 'ok')).toHaveLength(1);
      expect(results.find((r) => r !== 'ok')).toMatch(
        /last release owner is never revoked/,
      );
    });

    it('two operations racing for one bound step-up: exactly one spends it', async () => {
      const a = await owner();
      const binding = {
        idempotencyKey: `sha256:${'a'.repeat(64)}`,
        evidenceDigest: `sha256:${'b'.repeat(64)}`,
      };
      await bindStepUp(a, binding);
      const results = await Promise.all(
        [clients[1], clients[2]].map((c) =>
          c.$transaction(async (tx) => {
            const spent = await consumeReleaseControlElevation(
              tx,
              { userId: a.id, sessionId: a.sid, ...binding },
              now,
            );
            await tx.$executeRaw`SELECT pg_sleep(0.2)`;
            return spent;
          }),
        ),
      );
      expect(results.filter(Boolean)).toHaveLength(1);
    });
  },
);
