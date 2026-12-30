import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client, Pool, type QueryResultRow } from 'pg';
import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { UnauthorizedException } from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { BffSessionStore, type BffIdentityScope } from './bff-session.store';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffResponseLossProxy } from '../../test/support/bff-response-loss.spec-helper';
import {
  probeAfterProcessRestart,
  startCreationProcess,
} from '../../test/support/bff-restart-process.spec-helper';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
} from './bff-session-crypto.helper';

// Never point this suite at a managed/shared database. Every run creates a new
// database on the separately launched, disposable local BFF PostgreSQL fixture.
function fixtureUrl(raw = process.env.BFF_SESSION_TEST_DATABASE_URL): URL {
  if (!raw) throw new Error('BFF_SESSION_TEST_DATABASE_URL is required');
  const url = new URL(raw);
  if (
    url.search !== '' ||
    url.hash !== '' ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.pathname !== '/brightpath_bff_session_test'
  ) {
    throw new Error('A dedicated local BFF PostgreSQL fixture is required');
  }
  return url;
}

describe('BFF PostgreSQL admission only — not database conformance', () => {
  it('refuses missing, remote or option-overridden addresses without connecting', () => {
    const local =
      'postgresql://proof:fixture@127.0.0.1:5432/brightpath_bff_session_test';
    expect(fixtureUrl(local).hostname).toBe('127.0.0.1');
    expect(() => fixtureUrl('')).toThrow(
      'BFF_SESSION_TEST_DATABASE_URL is required',
    );
    for (const value of [
      local + '?host=remote.invalid',
      local + '?port=9999',
      local + '#fragment',
      local.replace('127.0.0.1', 'remote.invalid'),
      local.replace('brightpath_bff_session_test', 'production'),
      local.replace('postgresql:', 'https:'),
    ]) {
      expect(() => fixtureUrl(value)).toThrow(
        'A dedicated local BFF PostgreSQL fixture is required',
      );
    }
  });
});
// Gate [17] owns the database and independently floors every real case.
const describePg = process.env.BFF_SESSION_TEST_DATABASE_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

// PENDING-MIGRATION-COVERAGE: bff_login_attempts @ 20260906020000_durable_bff_sessions.sql
// PENDING-MIGRATION-COVERAGE: bff_sessions @ 20260906020000_durable_bff_sessions.sql
describePg(
  'ADR-005 durable BFF authority on real PostgreSQL [PENDING MIGRATION — NOT DEPLOYED: bff_login_attempts] [PENDING MIGRATION — NOT DEPLOYED: bff_sessions]',
  () => {
    const database = `brightpath_bff_${randomUUID().replaceAll('-', '')}`;
    const user = randomUUID();
    const otherUser = randomUUID();
    const tenant = randomUUID();
    const handleKey = randomBytes(32);
    const encryptionKey = randomBytes(32);
    const crypto = new BffSessionCrypto('test1', [
      {
        id: 'test1',
        handleKey,
        encryptionKey,
      },
    ]);
    const tokens = {
      accessToken: 'provider-access-canary',
      refreshToken: 'provider-refresh-canary',
    };
    let admin: Client;
    let owner: Client;
    let first: Client;
    let second: Client;
    let created = false;
    let secondPid: number;
    let poolA: Pool;
    let poolB: Pool;
    let prismaA: PrismaClient;
    let prismaB: PrismaClient;
    let storeA: BffSessionStore;
    let storeB: BffSessionStore;
    let databaseUrl: URL;

    const future = (seconds = 600) => new Date(Date.now() + seconds * 1000);
    async function query<T extends QueryResultRow = QueryResultRow>(
      client: Client,
      sql: string,
      args: unknown[] = [],
    ) {
      return client.query<T>(sql, args);
    }
    async function begin(client = first, who = user) {
      const attempt = randomUUID();
      await query(client, 'SELECT public.bff_begin_login($1,$2,$3)', [
        who,
        attempt,
        future(),
      ]);
      return attempt;
    }
    async function create(
      attempt: string,
      who = user,
      client = first,
      scope: 'identity' | 'tenant' = 'tenant',
    ) {
      const sessionId = randomUUID();
      const binding: BffCredentialBinding = {
        sessionId,
        userId: who,
        scope,
        tenantId: scope === 'tenant' ? tenant : null,
        generation: 0,
      };
      const handle = crypto.createHandle();
      const envelope = crypto.encrypt(tokens, binding);
      const result = await query(
        client,
        'SELECT public.bff_create_session($1,$2,$3,$4,$5,$6,$7,$8,$9) AS ok',
        [
          attempt,
          who,
          sessionId,
          scope,
          binding.tenantId,
          handle.digest,
          envelope,
          future(),
          future(1200),
        ],
      );
      return { ...handle, binding, ok: result.rows[0].ok, envelope };
    }
    type Session = Awaited<ReturnType<typeof create>>;
    const read = (session: Session, client = first) =>
      query(client, 'SELECT * FROM public.bff_read_session($1)', [
        session.digest,
      ]);
    const claim = (session: Session, attempt: string, client = first) =>
      query(client, 'SELECT * FROM public.bff_claim_refresh($1,$2,$3)', [
        session.digest,
        attempt,
        future(120),
      ]);
    async function finish(
      session: Session,
      attempt: string,
      client = first,
      generation = 0,
    ) {
      const handle = crypto.createHandle();
      const binding = { ...session.binding, generation: generation + 1 };
      const result = await query(
        client,
        'SELECT public.bff_finish_refresh($1,$2,$3,$4,$5,$6,$7) AS ok',
        [
          binding.sessionId,
          binding.userId,
          attempt,
          generation,
          handle.digest,
          crypto.encrypt(tokens, binding),
          future(),
        ],
      );
      return { ...session, ...handle, binding, ok: result.rows[0].ok };
    }
    const revoke = (session: Session, client = first) =>
      query(client, 'SELECT public.bff_revoke_session($1) AS ok', [
        session.digest,
      ]);

    async function observeBlockedSecond() {
      const firstPid = (await query(first, 'SELECT pg_backend_pid() AS pid'))
        .rows[0].pid;
      expect(firstPid).not.toBe(secondPid);
      for (let poll = 0; poll < 100; poll++) {
        const result = await query(
          owner,
          'SELECT $1::integer = ANY(pg_blocking_pids($2::integer)) AS blocked',
          [firstPid, secondPid],
        );
        if (result.rows[0].blocked) return;
        await new Promise((done) => setTimeout(done, 10));
      }
      throw new Error(
        'Expected second backend to wait on the first transaction',
      );
    }

    async function snapshot() {
      const result: Record<string, unknown> = {};
      for (const table of [
        'bff_session_principals',
        'bff_sessions',
        'bff_session_handle_history',
        'bff_session_events',
      ]) {
        result[table] = (
          await owner.query(`SELECT * FROM public.${table} ORDER BY 1`)
        ).rows;
      }
      return result;
    }

    beforeAll(async () => {
      const base = fixtureUrl();
      admin = new Client({ connectionString: base.toString() });
      await admin.connect();
      // The name is generated here, never supplied by configuration or a fixture.
      await admin.query(`CREATE DATABASE "${database}"`);
      created = true;
      base.pathname = `/${database}`;
      owner = new Client({ connectionString: base.toString() });
      first = new Client({ connectionString: base.toString() });
      second = new Client({ connectionString: base.toString() });
      await Promise.all([owner.connect(), first.connect(), second.connect()]);
      expect(
        Math.trunc(
          Number(
            (await owner.query('SHOW server_version_num')).rows[0]
              .server_version_num,
          ) / 10000,
        ),
      ).toBe(17);
      secondPid = (await query(second, 'SELECT pg_backend_pid() AS pid'))
        .rows[0].pid;
      await owner.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role BYPASSRLS; END IF;
    END $$;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email varchar(255), deleted_at timestamptz,
      is_anonymous boolean NOT NULL DEFAULT false, is_sso_user boolean NOT NULL DEFAULT false);
    GRANT SELECT ON auth.users TO service_role;
    CREATE TABLE public.tenants(id uuid PRIMARY KEY);
    CREATE TABLE public.native_session_preservation(id integer PRIMARY KEY, marker text NOT NULL);
    INSERT INTO public.native_session_preservation VALUES (1,'untouched');
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;`);
      expect(
        (
          await owner.query(
            "SELECT rolbypassrls FROM pg_roles WHERE rolname='service_role'",
          )
        ).rows[0].rolbypassrls,
      ).toBe(true);
      await query(owner, 'INSERT INTO auth.users(id) VALUES ($1),($2)', [
        user,
        otherUser,
      ]);
      await query(owner, 'INSERT INTO public.tenants(id) VALUES ($1)', [
        tenant,
      ]);
      // supabase/migrations is outside backend/ (INV-VERIFY-097), so the host
      // gate that owns this disposable database hands its path in; an unset
      // input fails loudly when the suite runs, never as a silent skip.
      const migrationsDir = process.env.MIGRATIONS_DIR;
      if (!migrationsDir) {
        throw new Error(
          'MIGRATIONS_DIR is required for the BFF session PostgreSQL proof',
        );
      }
      const migration = await readFile(
        resolve(migrationsDir, '20260906020000_durable_bff_sessions.sql'),
        'utf8',
      );
      // Mutations affect only this randomly named disposable database. They
      // never rewrite a migration or a production TypeScript file.
      const mutants: Record<string, [string, string]> = {
        'login-consumption': [
          'AND consumed_at IS NULL AND expires_at',
          'AND expires_at',
        ],
        'refresh-owner': [
          "AND state = 'ACTIVE' AND principal_epoch = current_epoch",
          "AND state IN ('ACTIVE','REFRESHING') AND principal_epoch = current_epoch",
        ],
        'historical-logout': [
          'WHERE h.handle_hash = p_hash;',
          'WHERE h.handle_hash = p_hash AND s.handle_hash = p_hash;',
        ],
        'login-epoch': ['AND epoch = current_epoch', 'AND epoch >= 0'],
      };
      const mutant = process.env.BFF_AUTH_EFFECTS_MUTATION;
      let sql = migration;
      if (mutant) {
        const replacement = mutants[mutant];
        if (!replacement || sql.split(replacement[0]).length !== 2)
          throw new Error('Unknown or ambiguous BFF SQL mutation');
        sql = sql.replace(...replacement);
      }
      await owner.query(sql);
      await owner.query(
        await readFile(
          resolve(migrationsDir, '20261213080000_sec061_refresh_family.sql'),
          'utf8',
        ),
      );
      databaseUrl = base;
      poolA = new Pool({
        connectionString: base.toString(),
        options: '-c role=service_role',
        max: 2,
      });
      poolB = new Pool({
        connectionString: base.toString(),
        options: '-c role=service_role',
        max: 2,
      });
      prismaA = new PrismaClient({
        adapter: new PrismaPg(poolA, { schema: 'public' }),
      });
      prismaB = new PrismaClient({
        adapter: new PrismaPg(poolB, { schema: 'public' }),
      });
      storeA = new BffSessionStore(prismaA, crypto);
      storeB = new BffSessionStore(prismaB, crypto);
      await Promise.all([
        first.query('SET ROLE service_role'),
        second.query('SET ROLE service_role'),
      ]);
    });

    afterAll(async () => {
      await Promise.all(
        [prismaA, prismaB]
          .filter(Boolean)
          .map((client) => client.$disconnect()),
      );
      await Promise.all(
        [poolA, poolB].filter(Boolean).map((pool) => pool.end()),
      );
      await Promise.all(
        [owner, first, second].filter(Boolean).map((client) => client.end()),
      );
      if (created) await admin.query(`DROP DATABASE "${database}"`);
      if (admin) await admin.end();
    });

    beforeEach(async () => {
      await owner.query('TRUNCATE public.bff_session_principals CASCADE');
    });

    it('uses private RLS-enabled tables and denies all client routine/table privileges', async () => {
      const tables = await owner.query(`SELECT c.relname,c.relrowsecurity,
      has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') AS anon_access,
      has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') AS user_access
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind='r' AND c.relname LIKE 'bff_%'`);
      expect(tables.rowCount).toBe(5);
      for (const row of tables.rows)
        expect(row).toMatchObject({
          relrowsecurity: true,
          anon_access: false,
          user_access: false,
        });
      const routines = await owner.query(`SELECT p.proname,
      has_function_privilege('anon',p.oid,'EXECUTE') AS anon_access,
      has_function_privilege('authenticated',p.oid,'EXECUTE') AS user_access,
      has_function_privilege('service_role',p.oid,'EXECUTE') AS backend_access
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proname LIKE 'bff_%'`);
      // 9 = 8 + bff_consume_refresh (SEC-061 / INV-SEC-235); each still has no client EXECUTE.
      expect(routines.rows.map((r) => r.proname)).toContain(
        'bff_consume_refresh',
      );
      expect(routines.rowCount).toBe(9);
      for (const row of routines.rows)
        expect(row).toMatchObject({
          anon_access: false,
          user_access: false,
          backend_access: true,
        });
      await owner.query('SET ROLE authenticated');
      try {
        await expect(
          owner.query('SELECT * FROM public.bff_sessions'),
        ).rejects.toMatchObject({ code: '42501' });
        await expect(
          query(owner, 'SELECT public.bff_revoke_all($1)', [user]),
        ).rejects.toMatchObject({ code: '42501' });
      } finally {
        await owner.query('RESET ROLE');
      }
      expect(
        (
          await owner.query(
            'SELECT marker FROM public.native_session_preservation',
          )
        ).rows,
      ).toEqual([{ marker: 'untouched' }]);
    });

    it('creates once, reads across instances and stores no plaintext credential or handle', async () => {
      const attempt = await begin();
      const session = await create(attempt);
      expect(session.ok).toBe(true);
      expect((await create(attempt)).ok).toBe(false);
      const rows = (await read(session, second)).rows;
      expect(rows).toHaveLength(1);
      expect(
        crypto.decrypt(rows[0].credential_envelope, session.binding),
      ).toEqual(tokens);
      const serialized = JSON.stringify(rows);
      for (const secret of [
        session.handle,
        tokens.accessToken,
        tokens.refreshToken,
      ])
        expect(serialized).not.toContain(secret);
      expect(
        (
          await query(second, 'SELECT * FROM public.bff_read_session($1)', [
            session.handle,
          ])
        ).rowCount,
      ).toBe(0);
      expect(
        (await read({ ...session, digest: crypto.createHandle().digest }))
          .rowCount,
      ).toBe(0);
    });

    it('binds login attempts to verified identity, expiry and explicit pretenant scope', async () => {
      const attempt = await begin();
      await begin(first, otherUser);
      expect((await create(attempt, otherUser)).ok).toBe(false);
      const identity = await create(attempt, user, first, 'identity');
      expect(identity.ok).toBe(true);
      expect((await read(identity)).rows[0]).toMatchObject({
        scope: 'identity',
        tenant_id: null,
      });
      const expired = await begin();
      await query(
        owner,
        "UPDATE public.bff_login_attempts SET created_at=clock_timestamp()-interval '2 hours', expires_at=clock_timestamp()-interval '1 hour' WHERE id=$1",
        [expired],
      );
      expect((await create(expired)).ok).toBe(false);
      await expect(
        query(first, 'SELECT public.bff_begin_login($1,$2,$3)', [
          user,
          randomUUID(),
          new Date(0),
        ]),
      ).rejects.toThrow('BFF login lifetime refused');
    });

    it('admits exactly one concurrent refresh owner, hiding pending sessions', async () => {
      const session = await create(await begin());
      const attempts = [randomUUID(), randomUUID()];
      const results = await Promise.all([
        claim(session, attempts[0]),
        claim(session, attempts[1], second),
      ]);
      expect(results.map((result) => result.rowCount).sort()).toEqual([0, 1]);
      expect((await read(session)).rowCount).toBe(0);
      const winner = results[0].rowCount === 1 ? attempts[0] : attempts[1];
      const next = await finish(session, winner, second);
      expect(next.ok).toBe(true);
      expect((await read(session)).rowCount).toBe(0);
      const row = (await read(next)).rows[0];
      expect(row.generation).toBe(1);
      expect(crypto.decrypt(row.credential_envelope, next.binding)).toEqual(
        tokens,
      );
      expect((await claim(session, randomUUID())).rowCount).toBe(0);
      expect((await finish(session, winner)).ok).toBe(false);
    });

    it('cannot finalize after logout or resurrect terminal credentials', async () => {
      const session = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      expect((await revoke(session, second)).rows[0].ok).toBe(true);
      expect((await finish(session, attempt)).ok).toBe(false);
      expect((await read(session)).rowCount).toBe(0);
      expect((await claim(session, randomUUID())).rowCount).toBe(0);
      expect((await revoke(session)).rows[0].ok).toBe(false);
      expect(
        (
          await query(
            owner,
            'SELECT state,credential_envelope FROM public.bff_sessions WHERE id=$1',
            [session.binding.sessionId],
          )
        ).rows[0],
      ).toEqual({ state: 'REVOKED', credential_envelope: null });
    });

    it('permits a stale handle to revoke only its own session after rotation, never read it', async () => {
      const session = await create(await begin());
      const unrelated = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      const rotated = await finish(session, attempt);
      expect(rotated.ok).toBe(true);
      expect((await read(session)).rowCount).toBe(0);
      expect((await revoke(session, second)).rows[0].ok).toBe(true);
      expect((await read(rotated)).rowCount).toBe(0);
      expect((await read(unrelated)).rowCount).toBe(1);
    });

    it('requires exact refresh attempt and generation and fences ambiguous refresh permanently', async () => {
      const session = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      expect((await finish(session, randomUUID())).ok).toBe(false);
      expect((await finish(session, attempt, second, 1)).ok).toBe(false);
      expect(
        (
          await query(
            second,
            'SELECT public.bff_fail_refresh($1,$2,$3,$4) AS ok',
            [session.binding.sessionId, user, attempt, 0],
          )
        ).rows[0].ok,
      ).toBe(true);
      expect((await finish(session, attempt)).ok).toBe(false);
      expect((await claim(session, randomUUID())).rowCount).toBe(0);
      expect(
        (
          await query(
            owner,
            'SELECT state,credential_envelope FROM public.bff_sessions WHERE id=$1',
            [session.binding.sessionId],
          )
        ).rows[0],
      ).toEqual({ state: 'REAUTH_REQUIRED', credential_envelope: null });
    });

    it('never reclaims an expired refresh lease or extends an expired session', async () => {
      const session = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      await query(
        owner,
        "UPDATE public.bff_sessions SET refresh_deadline=clock_timestamp()-interval '1 second' WHERE id=$1",
        [session.binding.sessionId],
      );
      expect((await finish(session, attempt)).ok).toBe(false);
      expect((await claim(session, randomUUID())).rowCount).toBe(0);
      const active = await create(await begin());
      await query(
        owner,
        "UPDATE public.bff_sessions SET created_at=clock_timestamp()-interval '2 hours', idle_expires_at=clock_timestamp()-interval '1 hour' WHERE id=$1",
        [active.binding.sessionId],
      );
      expect((await read(active)).rowCount).toBe(0);
      expect((await claim(active, randomUUID())).rowCount).toBe(0);
    });

    it('fences login attempts started before global logout but admits genuinely new login', async () => {
      const oldAttempt = await begin();
      const session = await create(await begin());
      const unrelated = await create(await begin(first, otherUser), otherUser);
      await query(second, 'SELECT public.bff_revoke_all($1)', [user]);
      expect((await create(oldAttempt)).ok).toBe(false);
      expect((await read(session)).rowCount).toBe(0);
      expect((await read(unrelated)).rowCount).toBe(1);
      expect((await create(await begin())).ok).toBe(true);
    });

    it('serializes concurrent creation/global logout so the old attempt leaves no active session', async () => {
      const attempt = await begin();
      const [session] = await Promise.all([
        create(attempt),
        query(second, 'SELECT public.bff_revoke_all($1)', [user]),
      ]);
      expect((await read(session)).rowCount).toBe(0);
      expect((await create(attempt)).ok).toBe(false);
    });

    it('serializes concurrent refresh/global logout with no surviving credential generation', async () => {
      const session = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      const [rotated] = await Promise.all([
        finish(session, attempt),
        query(second, 'SELECT public.bff_revoke_all($1)', [user]),
      ]);
      expect((await read(rotated)).rowCount).toBe(0);
      expect((await read(session)).rowCount).toBe(0);
    });

    it('rolls back session creation and ticket consumption when event persistence fails', async () => {
      const attempt = await begin();
      await owner.query(
        'REVOKE INSERT ON public.bff_session_events FROM service_role',
      );
      try {
        await expect(create(attempt)).rejects.toMatchObject({ code: '42501' });
      } finally {
        await owner.query(
          'GRANT INSERT ON public.bff_session_events TO service_role',
        );
      }
      expect(
        (await owner.query('SELECT * FROM public.bff_sessions')).rowCount,
      ).toBe(0);
      expect((await create(attempt)).ok).toBe(true);
    });

    it.each(['create-first', 'logout-first'])(
      'forces both creation/global logout commit orders: %s',
      async (order) => {
        const attempt = await begin();
        let pending: Promise<unknown> | undefined;
        let session: Session | undefined;
        await first.query('BEGIN');
        try {
          if (order === 'create-first') {
            session = await create(attempt);
            pending = query(second, 'SELECT public.bff_revoke_all($1)', [user]);
          } else {
            await query(first, 'SELECT public.bff_revoke_all($1)', [user]);
            pending = create(attempt, user, second).then((result) => {
              session = result;
            });
          }
          await observeBlockedSecond();
          await first.query('COMMIT');
          await pending;
          expect(session).toBeDefined();
          expect(session!.ok).toBe(order === 'create-first');
          expect((await read(session!)).rowCount).toBe(0);
        } finally {
          await first.query('ROLLBACK');
          await pending;
        }
      },
    );

    it.each([
      ['refresh-first', 'one'],
      ['logout-first', 'one'],
      ['refresh-first', 'all'],
      ['logout-first', 'all'],
    ])('forces refresh/logout commit order %s for %s', async (order, kind) => {
      const session = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      const logout = (client: Client) =>
        kind === 'one'
          ? revoke(session, client)
          : query(client, 'SELECT public.bff_revoke_all($1)', [user]);
      let rotated: Session | undefined;
      let pending: Promise<unknown> | undefined;
      await first.query('BEGIN');
      try {
        if (order === 'refresh-first') {
          rotated = await finish(session, attempt);
          pending = logout(second);
        } else {
          await logout(first);
          pending = finish(session, attempt, second).then((result) => {
            rotated = result;
          });
        }
        await observeBlockedSecond();
        await first.query('COMMIT');
        await pending;
        expect(rotated).toBeDefined();
        expect(rotated!.ok).toBe(order === 'refresh-first');
        expect((await read(rotated!)).rowCount).toBe(0);
        expect((await read(session)).rowCount).toBe(0);
      } finally {
        await first.query('ROLLBACK');
        await pending;
      }
    });

    it.each(['claim', 'finish', 'revoke', 'all'])(
      'rolls back the complete authority/history/event change on %s event failure',
      async (operation) => {
        const session = await create(await begin());
        const attempt = randomUUID();
        if (operation === 'finish') await claim(session, attempt);
        const before = await snapshot();
        await owner.query(
          'REVOKE INSERT ON public.bff_session_events FROM service_role',
        );
        try {
          const work =
            operation === 'claim'
              ? claim(session, attempt)
              : operation === 'finish'
                ? finish(session, attempt)
                : operation === 'revoke'
                  ? revoke(session)
                  : query(first, 'SELECT public.bff_revoke_all($1)', [user]);
          await expect(work).rejects.toMatchObject({ code: '42501' });
        } finally {
          await owner.query(
            'GRANT INSERT ON public.bff_session_events TO service_role',
          );
        }
        expect(await snapshot()).toEqual(before);
        if (operation === 'finish')
          expect((await claim(session, randomUUID())).rowCount).toBe(0);
      },
    );

    it('rejects recycling this or another retained session history hash atomically', async () => {
      const session = await create(await begin());
      const unrelated = await create(await begin());
      const attempt = randomUUID();
      await claim(session, attempt);
      const rotated = await finish(session, attempt);
      const nextAttempt = randomUUID();
      await claim(rotated, nextAttempt);
      const before = await snapshot();
      for (const oldHash of [session.digest, unrelated.digest]) {
        await expect(
          query(
            first,
            'SELECT public.bff_finish_refresh($1,$2,$3,$4,$5,$6,$7)',
            [
              session.binding.sessionId,
              user,
              nextAttempt,
              1,
              oldHash,
              crypto.encrypt(tokens, { ...session.binding, generation: 2 }),
              future(),
            ],
          ),
        ).rejects.toMatchObject({ code: '23505' });
        expect(await snapshot()).toEqual(before);
      }
    });

    it('rejects invalid scope/lifetimes without consuming the admitted login attempt', async () => {
      const attempt = await begin();
      const handle = crypto.createHandle();
      const args = [
        attempt,
        user,
        randomUUID(),
        'tenant',
        null,
        handle.digest,
        'test-envelope',
        future(),
        future(1200),
      ];
      await expect(
        query(
          first,
          'SELECT public.bff_create_session($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          args,
        ),
      ).rejects.toMatchObject({ code: '23514' });
      args[3] = 'identity';
      args[7] = future(1300);
      expect(
        (
          await query(
            first,
            'SELECT public.bff_create_session($1,$2,$3,$4,$5,$6,$7,$8,$9) AS ok',
            args,
          )
        ).rows[0].ok,
      ).toBe(false);
      expect((await create(attempt)).ok).toBe(true);
    });

    it('joins the actual Prisma adapters and crypto across creation, refresh and stale-handle logout', async () => {
      expect(await prismaA.$queryRaw`SELECT current_user AS role`).toEqual([
        { role: 'service_role' },
      ]);
      const attempt = await storeA.beginLogin(user, future());
      const session = await storeA.create(
        attempt,
        { userId: user, scope: 'tenant', tenantId: tenant },
        tokens,
        future(),
        future(1200),
      );
      expect((await storeB.load(session.handle)).credentials).toEqual(tokens);
      const refresh = await storeA.claimRefresh(session.handle, future(120));
      const changed = {
        accessToken: 'new-access-canary',
        refreshToken: 'new-refresh-canary',
      };
      const rotated = await storeB.finishRefresh(refresh, changed, future());
      await expect(storeA.load(session.handle)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect((await storeA.load(rotated.handle)).credentials).toEqual(changed);
      expect(await storeB.revoke(session.handle)).toBe(true);
      await expect(storeA.load(rotated.handle)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('fences old creation, duplicate refresh and late completion through actual Prisma adapters', async () => {
      const oldAttempt = await storeA.beginLogin(user, future());
      await storeB.revokeAll(user);
      await expect(
        storeA.create(
          oldAttempt,
          { userId: user, scope: 'tenant', tenantId: tenant },
          tokens,
          future(),
          future(1200),
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      const session = await storeA.create(
        await storeA.beginLogin(user, future()),
        { userId: user, scope: 'tenant', tenantId: tenant },
        tokens,
        future(),
        future(1200),
      );
      const claims = await Promise.allSettled([
        storeA.claimRefresh(session.handle, future(120)),
        storeB.claimRefresh(session.handle, future(120)),
      ]);
      const winners = claims.filter((claim) => claim.status === 'fulfilled');
      expect(winners).toHaveLength(1);
      expect(
        claims.filter((claim) => claim.status === 'rejected'),
      ).toHaveLength(1);
      await storeB.revokeAll(user);
      const winner = winners[0] as PromiseFulfilledResult<
        Awaited<ReturnType<BffSessionStore['claimRefresh']>>
      >;
      await expect(
        storeA.finishRefresh(winner.value, tokens, future()),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(await storeA.failRefresh(winner.value)).toBe(false);
    });

    it('rejects corrupted ciphertext and leaves a failed decode claim durably fenced', async () => {
      const session = await storeA.create(
        await storeA.beginLogin(user, future()),
        { userId: user, scope: 'tenant', tenantId: tenant },
        tokens,
        future(),
        future(1200),
      );
      await query(
        owner,
        "UPDATE public.bff_sessions SET credential_envelope='corrupted-envelope' WHERE id=$1",
        [session.binding.sessionId],
      );
      await expect(storeB.load(session.handle)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(
        storeA.claimRefresh(session.handle, future(120)),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(
        (
          await query(
            owner,
            'SELECT state FROM public.bff_sessions WHERE id=$1',
            [session.binding.sessionId],
          )
        ).rows[0].state,
      ).toBe('REFRESHING');
      await expect(
        storeB.claimRefresh(session.handle, future(120)),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('maps actual Prisma missing-function and privilege errors without exposing query details', async () => {
      const handle = crypto.createHandle().handle;
      await owner.query(
        'ALTER FUNCTION public.bff_read_session(text) RENAME TO bff_read_session_test_hold',
      );
      try {
        await expect(storeA.load(handle)).rejects.toBeInstanceOf(
          PendingMigrationException,
        );
      } finally {
        await owner.query(
          'ALTER FUNCTION public.bff_read_session_test_hold(text) RENAME TO bff_read_session',
        );
      }
      await owner.query(
        'REVOKE EXECUTE ON FUNCTION public.bff_read_session(text) FROM service_role',
      );
      try {
        await expect(storeB.load(handle)).rejects.toThrow(
          releaseAuthorityUnavailable(),
        );
      } finally {
        await owner.query(
          'GRANT EXECUTE ON FUNCTION public.bff_read_session(text) TO service_role',
        );
      }
    });

    it('resolves literal case-insensitive email without LIKE wildcard expansion on real PostgreSQL', async () => {
      const provider = {
        password: jest
          .fn()
          .mockRejectedValue(
            new UnauthorizedException('fixture provider stop'),
          ),
        refresh: jest.fn(),
      };
      const lifecycle = new BffSessionLifecycle(
        prismaA,
        storeA,
        provider,
        { validateProviderAccessToken: jest.fn() },
        { authenticate: jest.fn() },
        {
          idleMs: 600000,
          absoluteMs: 1200000,
          loginAttemptMs: 30000,
          refreshAttemptMs: 10000,
        },
      );
      for (const email of [
        'a_b@example.test',
        'a%b@example.test',
        'a\\b@example.test',
      ]) {
        await query(owner, 'UPDATE auth.users SET email=$1 WHERE id=$2', [
          email,
          user,
        ]);
        await query(owner, 'UPDATE auth.users SET email=$1 WHERE id=$2', [
          'axb@example.test',
          otherUser,
        ]);
        await expect(
          lifecycle.passwordLogin(email.toUpperCase(), 'test-password'),
        ).rejects.toThrow('Authentication failed');
      }
      // Reaching the provider (not the message) proves the literal lookup
      // resolved; INV-SEC-020 collapses every credential failure to one result.
      expect(provider.password).toHaveBeenCalledTimes(3);
      const attempts = await owner.query(
        'SELECT user_id FROM public.bff_login_attempts',
      );
      expect(attempts.rows).toEqual([
        { user_id: user },
        { user_id: user },
        { user_id: user },
      ]);
    });

    it('revokes actual committed creation when its acknowledgement is lost before publishing the handle', async () => {
      const lostAck = new BffSessionStore(
        {
          $queryRaw: async <T>(statement: Prisma.Sql) => {
            const result = await prismaA.$queryRaw<T>(statement);
            if (statement.text.includes('bff_create_session'))
              throw new Error('fixture lost acknowledgement');
            return result;
          },
        },
        crypto,
      );
      await expect(
        lostAck.create(
          await storeA.beginLogin(user, future()),
          { userId: user, tenantId: tenant, scope: 'tenant' },
          tokens,
          future(),
          future(1200),
        ),
      ).rejects.toThrow(releaseAuthorityUnavailable());
      expect(
        (
          await owner.query(
            'SELECT state,credential_envelope FROM public.bff_sessions',
          )
        ).rows,
      ).toEqual([{ state: 'REVOKED', credential_envelope: null }]);
    });

    it('revokes a committed refresh through historical handle after losing the finalization acknowledgement', async () => {
      const session = await storeA.create(
        await storeA.beginLogin(user, future()),
        { userId: user, tenantId: tenant, scope: 'tenant' },
        tokens,
        future(),
        future(1200),
      );
      const lostAck = new BffSessionStore(
        {
          $queryRaw: async <T>(statement: Prisma.Sql) => {
            const result = await prismaA.$queryRaw<T>(statement);
            if (statement.text.includes('bff_finish_refresh'))
              throw new Error('fixture lost acknowledgement');
            return result;
          },
        },
        crypto,
      );
      const provider = {
        password: jest.fn(),
        refresh: jest.fn().mockResolvedValue(tokens),
      };
      const authenticator = { authenticate: jest.fn() };
      const lifecycle = new BffSessionLifecycle(
        prismaA,
        lostAck,
        provider,
        {
          validateProviderAccessToken: jest
            .fn()
            .mockResolvedValue({ userId: user, tenant_id: tenant }),
        },
        authenticator,
        {
          idleMs: 600000,
          absoluteMs: 1200000,
          loginAttemptMs: 30000,
          refreshAttemptMs: 10000,
        },
      );
      await expect(lifecycle.refresh(session.handle)).rejects.toThrow(
        releaseAuthorityUnavailable(),
      );
      expect(
        (
          await owner.query(
            'SELECT state,generation,credential_envelope FROM public.bff_sessions',
          )
        ).rows,
      ).toEqual([
        { state: 'REVOKED', generation: 1, credential_envelope: null },
      ]);
      expect(provider.refresh).toHaveBeenCalledTimes(1);
      expect(authenticator.authenticate).not.toHaveBeenCalled();
    });

    const policy = {
      idleMs: 600000,
      absoluteMs: 1200000,
      loginAttemptMs: 30000,
      refreshAttemptMs: 10000,
    };
    const scope: BffIdentityScope = {
      userId: user,
      tenantId: tenant,
      scope: 'tenant',
    };
    const createStored = async (store = storeA, attempt?: string) =>
      store.create(
        attempt ?? (await store.beginLogin(user, future())),
        scope,
        tokens,
        future(),
        future(1200),
      );
    const events = async () =>
      (
        await owner.query(
          'SELECT kind FROM public.bff_session_events ORDER BY created_at,id',
        )
      ).rows.map((row) => row.kind);
    const rows = async () =>
      (
        await owner.query(
          'SELECT state,generation,credential_envelope FROM public.bff_sessions',
        )
      ).rows;
    const restart = (handle: string) =>
      probeAfterProcessRestart({
        url: databaseUrl.toString(),
        handle,
        handleKey: handleKey.toString('hex'),
        encryptionKey: encryptionKey.toString('hex'),
      });
    async function loseResponse(
      routine: string,
      witness: () => Promise<void>,
      work: (store: BffSessionStore, db: PrismaClient) => Promise<void>,
    ) {
      const proxy = new BffResponseLossProxy(Number(databaseUrl.port));
      const url = await proxy.listen(databaseUrl);
      const pool = new Pool({
        connectionString: url.toString(),
        options: '-c role=service_role',
        max: 1,
        connectionTimeoutMillis: 5000,
      });
      pool.on('error', () => undefined); // Expected peer reset; queries still reject.
      const db = new PrismaClient({ adapter: new PrismaPg(pool) });
      try {
        expect(await db.$queryRaw`SELECT pg_backend_pid() AS pid`).not.toEqual(
          (await owner.query('SELECT pg_backend_pid() AS pid')).rows,
        );
        proxy.arm(routine, witness);
        await work(new BffSessionStore(db, crypto), db);
        await proxy.loss;
      } finally {
        await db.$disconnect();
        await pool.end();
        await proxy.close();
      }
    }

    it('BP-GLOBAL-AC-004 declared sign-in attempt has one session under real blocked concurrent creation', async () => {
      const attempt = await begin();
      let pending: ReturnType<typeof create> | undefined;
      await first.query('BEGIN');
      try {
        const winner = await create(attempt);
        expect(winner.ok).toBe(true);
        pending = create(attempt, user, second);
        await observeBlockedSecond();
        await first.query('COMMIT');
        expect((await pending).ok).toBe(false);
        expect(await events()).toEqual(['CREATED']);
        expect(await rows()).toHaveLength(1);
        expect((await read(winner)).rowCount).toBe(1);
      } finally {
        await first.query('ROLLBACK');
        await pending;
      }
    });

    it('BP-GLOBAL-AC-004 distinct intentional sign-in attempts for the same identity remain distinct', async () => {
      const attempts = [
        await storeA.beginLogin(user, future()),
        await storeB.beginLogin(user, future()),
      ];
      expect(attempts[0]).not.toBe(attempts[1]);
      const sessions = await Promise.all([
        createStored(storeA, attempts[0]),
        createStored(storeB, attempts[1]),
      ]);
      expect(sessions[0].binding.sessionId).not.toBe(
        sessions[1].binding.sessionId,
      );
      expect(await rows()).toHaveLength(2);
      expect(await events()).toEqual(['CREATED', 'CREATED']);
    });

    it('BP-GLOBAL-AC-005 wire-lost login reservation commits no session and is never retried', async () => {
      await loseResponse(
        'bff_begin_login',
        async () => {
          expect(
            (await owner.query('SELECT * FROM public.bff_login_attempts'))
              .rowCount,
          ).toBe(1);
          expect(await rows()).toEqual([]);
        },
        async (store) => {
          await expect(store.beginLogin(user, future())).rejects.toThrow(
            releaseAuthorityUnavailable(),
          );
        },
      );
      expect(await rows()).toEqual([]);
      expect(await events()).toEqual([]);
      expect(
        (await owner.query('SELECT * FROM public.bff_login_attempts')).rowCount,
      ).toBe(1);
    });

    it('BP-GLOBAL-AC-004/005 wire-lost creation commits once, revokes undisclosed custody and refuses replay', async () => {
      const attempt = await storeA.beginLogin(user, future());
      let capturedHandle = '';
      const capture = jest.spyOn(crypto, 'createHandle');
      try {
        await loseResponse(
          'bff_create_session',
          async () => {
            expect(await rows()).toMatchObject([
              { state: 'ACTIVE', generation: 0 },
            ]);
            expect(await events()).toEqual(['CREATED']);
          },
          async (store) => {
            await expect(createStored(store, attempt)).rejects.toThrow(
              releaseAuthorityUnavailable(),
            );
          },
        );
        capturedHandle = capture.mock.results[0].value.handle;
      } finally {
        capture.mockRestore();
      }
      expect(await rows()).toEqual([
        { state: 'REVOKED', generation: 0, credential_envelope: null },
      ]);
      await restart(capturedHandle);
      await expect(createStored(storeB, attempt)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(await events()).toEqual(['CREATED', 'REVOKED']);
    });

    it('BP-GLOBAL-AC-005 wire-lost refresh claim survives process restart without a second provider exchange', async () => {
      const session = await createStored();
      const provider = {
        password: jest.fn(),
        refresh: jest.fn().mockResolvedValue(tokens),
      };
      await loseResponse(
        'bff_claim_refresh',
        async () => {
          expect(await rows()).toMatchObject([
            { state: 'REFRESHING', generation: 0 },
          ]);
          expect(await events()).toEqual(['CREATED', 'REFRESH_CLAIMED']);
        },
        async (store, db) => {
          const lifecycle = new BffSessionLifecycle(
            db,
            store,
            provider,
            { validateProviderAccessToken: jest.fn() },
            { authenticate: jest.fn() },
            policy,
          );
          await expect(lifecycle.refresh(session.handle)).rejects.toThrow(
            releaseAuthorityUnavailable(),
          );
        },
      );
      expect(provider.refresh).not.toHaveBeenCalled();
      await restart(session.handle);
      expect(await events()).toEqual(['CREATED', 'REFRESH_CLAIMED']);
    });

    it('BP-GLOBAL-AC-005 wire-lost refresh finalization revokes generation one via historical handle after commit', async () => {
      const session = await createStored();
      const provider = {
        password: jest.fn(),
        refresh: jest.fn().mockResolvedValue(tokens),
      };
      await loseResponse(
        'bff_finish_refresh',
        async () => {
          expect(await rows()).toMatchObject([
            { state: 'ACTIVE', generation: 1 },
          ]);
          expect(await events()).toEqual([
            'CREATED',
            'REFRESH_CLAIMED',
            'REFRESHED',
          ]);
        },
        async (store, db) => {
          const strategy = {
            validateProviderAccessToken: jest
              .fn()
              .mockResolvedValue({ userId: user, tenant_id: tenant }),
          };
          const lifecycle = new BffSessionLifecycle(
            db,
            store,
            provider,
            strategy,
            new BffSessionAuthenticator(store, strategy),
            policy,
          );
          await expect(lifecycle.refresh(session.handle)).rejects.toThrow(
            releaseAuthorityUnavailable(),
          );
        },
      );
      expect(await rows()).toEqual([
        { state: 'REVOKED', generation: 1, credential_envelope: null },
      ]);
      expect(provider.refresh).toHaveBeenCalledTimes(1);
      await restart(session.handle);
      expect(await events()).toEqual([
        'CREATED',
        'REFRESH_CLAIMED',
        'REFRESHED',
        'REVOKED',
      ]);
    });

    it('BP-GLOBAL-AC-004/005 wire-lost logout reconciles from another process without another REVOKED event', async () => {
      const session = await createStored();
      await loseResponse(
        'bff_revoke_session',
        async () => {
          expect(await rows()).toEqual([
            { state: 'REVOKED', generation: 0, credential_envelope: null },
          ]);
        },
        async (store) => {
          await expect(store.revoke(session.handle)).rejects.toThrow(
            releaseAuthorityUnavailable(),
          );
        },
      );
      await restart(session.handle);
      expect(await storeB.revoke(session.handle)).toBe(false);
      expect(await events()).toEqual(['CREATED', 'REVOKED']);
    });

    it('BP-GLOBAL-AC-004/005 kills the writer after committed sign-in before its reply; a restarted writer refuses the same attempt', async () => {
      const attempt = await storeA.beginLogin(user, future());
      const proxy = new BffResponseLossProxy(Number(databaseUrl.port));
      const url = await proxy.listen(databaseUrl);
      const input = {
        mode: 'create' as const,
        url: url.toString(),
        attempt,
        userId: user,
        tenantId: tenant,
        handleKey: handleKey.toString('hex'),
        encryptionKey: encryptionKey.toString('hex'),
      };
      let writer: ReturnType<typeof startCreationProcess> | undefined;
      try {
        proxy.arm('bff_create_session', async () => {
          expect(await rows()).toMatchObject([
            { state: 'ACTIVE', generation: 0 },
          ]);
          expect(await events()).toEqual(['CREATED']);
          if (!writer) throw new Error('Writer was not started');
          writer.crash();
          expect(await writer.result).toEqual({
            code: null,
            signal: 'SIGKILL',
            messages: [],
          });
        });
        writer = startCreationProcess(input);
        await proxy.loss;
        const restarted = startCreationProcess({
          ...input,
          url: databaseUrl.toString(),
        });
        expect(restarted.pid).not.toBe(writer.pid);
        expect(await restarted.result).toEqual({
          code: 0,
          signal: null,
          messages: ['attempt-refused'],
        });
        expect(await rows()).toHaveLength(1);
        expect(await events()).toEqual(['CREATED']);
        console.log(
          'PROCESS_CRASH_PROOF: writer killed after commit before reply; restarted writer refused the same attempt',
        );
      } finally {
        await proxy.close();
        await writer?.result;
      }
    });
  },
);
