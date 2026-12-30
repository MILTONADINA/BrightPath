import { randomBytes } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffSessionStore } from './bff-session.store';

// G-4 (PROFILE-R2 independent review): the pre-principal response control covers
// sign-in, refresh and logout (auth.bff.web_session_login / _refresh / _logout,
// ADR-007 section 7). This spec counts the durable effect rows one request writes
// (bff_sessions and bff_session_events) for each operation, through the REAL
// BffSessionStore, BffSessionLifecycle and BffSessionAuthenticator.
//
// The database is an in-process model of the bff_* functions in
// supabase/migrations/20260906020000_durable_bff_sessions.sql, written by hand from
// that file. Each model call runs synchronously, so one statement is atomic (the
// row lock of one function call). It is NOT PostgreSQL: it proves the TypeScript
// call pattern and the effect counts under the migration's stated semantics, not
// the SQL itself, real row locking, or a lost acknowledgement. See
// docs/evidence/r2-review-followups-20261201.md (NOT_PROVEN list).

const EMAIL = 'teacher@example.test';
const USER = '20000000-0000-4000-8000-000000000001';
const TENANT = '30000000-0000-4000-8000-000000000001';
const TOKENS = { accessToken: 'access-canary', refreshToken: 'refresh-canary' };
const POLICY = {
  idleMs: 600000,
  absoluteMs: 3600000,
  loginAttemptMs: 60000,
  refreshAttemptMs: 30000,
};

type SessionState = 'ACTIVE' | 'REFRESHING' | 'REVOKED' | 'REAUTH_REQUIRED';

interface SessionRow {
  id: string;
  user_id: string;
  scope: string;
  tenant_id: string | null;
  principal_epoch: number;
  handle_hash: string;
  credential_envelope: string | null;
  idle_expires_at: Date;
  absolute_expires_at: Date;
  state: SessionState;
  generation: number;
  refresh_attempt: string | null;
  refresh_deadline: Date | null;
  terminal_at: Date | null;
}

interface EventRow {
  user_id: string;
  session_id: string | null;
  kind: string;
}

interface AttemptRow {
  user: string;
  epoch: number;
  expiresAt: number;
  consumed: boolean;
}

/** In-process model of the bff_* functions; every value is a row the function would return. */
function bffModel() {
  const epochs = new Map<string, number>();
  const attempts = new Map<string, AttemptRow>();
  const sessions: SessionRow[] = [];
  const history: Array<{ handle_hash: string; session_id: string }> = [];
  const events: EventRow[] = [];
  const users = new Map<string, string>([[EMAIL.toLowerCase(), USER]]);
  const now = () => Date.now();
  const epochOf = (user: string) => epochs.get(user) ?? 0;
  const copy = (row: SessionRow) => ({ ...row });
  const ok = (value: boolean) => [{ ok: value }];

  function run(sql: Prisma.Sql): unknown[] {
    const text = sql.text;
    const [a, b, c, d, e, f, g, h, i] = sql.values;
    // Consumption changes the existing session row, not the effect-row cardinality.
    if (text.includes('bff_consume_refresh')) return ok(true);
    if (text.includes('FROM auth.users')) {
      const id = users.get(String(a).toLowerCase());
      return id ? [{ id }] : [];
    }
    if (text.includes('bff_begin_login')) {
      // (user, attempt, expires)
      const epoch = epochOf(a);
      epochs.set(a, epoch);
      attempts.set(b, {
        user: a,
        epoch,
        expiresAt: (c as Date).getTime(),
        consumed: false,
      });
      return [{ epoch }];
    }
    if (text.includes('bff_create_session')) {
      // (attempt, user, session, scope, tenant, hash, envelope, idle, absolute)
      const attempt = attempts.get(a);
      const epoch = epochs.get(b);
      if (
        epoch === undefined ||
        !attempt ||
        attempt.consumed ||
        attempt.user !== b ||
        attempt.epoch !== epoch ||
        attempt.expiresAt <= now() ||
        (h as Date).getTime() <= now() ||
        (h as Date).getTime() > (i as Date).getTime()
      )
        return ok(false);
      attempt.consumed = true;
      sessions.push({
        id: c,
        user_id: b,
        scope: d,
        tenant_id: e,
        principal_epoch: epoch,
        handle_hash: f,
        credential_envelope: g,
        idle_expires_at: h as Date,
        absolute_expires_at: i as Date,
        state: 'ACTIVE',
        generation: 0,
        refresh_attempt: null,
        refresh_deadline: null,
        terminal_at: null,
      });
      history.push({ handle_hash: f, session_id: c });
      events.push({ user_id: b, session_id: c, kind: 'CREATED' });
      return ok(true);
    }
    if (text.includes('bff_read_session')) {
      // (hash)
      return sessions
        .filter(
          (s) =>
            s.handle_hash === a &&
            s.principal_epoch === epochOf(s.user_id) &&
            s.state === 'ACTIVE' &&
            s.idle_expires_at.getTime() > now() &&
            s.absolute_expires_at.getTime() > now(),
        )
        .map(copy);
    }
    if (text.includes('bff_claim_refresh')) {
      // (hash, attempt, deadline)
      const owner = sessions.find((s) => s.handle_hash === a);
      if (!owner || !b || !((c as Date).getTime() > now())) return [];
      const current = epochOf(owner.user_id);
      const claimed = sessions.find(
        (s) =>
          s.handle_hash === a &&
          s.user_id === owner.user_id &&
          s.state === 'ACTIVE' &&
          s.principal_epoch === current &&
          s.idle_expires_at.getTime() >= (c as Date).getTime() &&
          s.absolute_expires_at.getTime() >= (c as Date).getTime(),
      );
      if (!claimed) return [];
      claimed.state = 'REFRESHING';
      claimed.refresh_attempt = b;
      claimed.refresh_deadline = c as Date;
      events.push({
        user_id: owner.user_id,
        session_id: claimed.id,
        kind: 'REFRESH_CLAIMED',
      });
      return [copy(claimed)];
    }
    if (text.includes('bff_finish_refresh')) {
      // (session, user, attempt, generation, hash, envelope, idle)
      const current = epochOf(b);
      const idle = g as Date;
      if (!(idle.getTime() > now())) return ok(false);
      const s = sessions.find(
        (x) =>
          x.id === a &&
          x.user_id === b &&
          x.state === 'REFRESHING' &&
          x.principal_epoch === current &&
          x.generation === d &&
          x.refresh_attempt === c &&
          (x.refresh_deadline?.getTime() ?? 0) > now() &&
          x.idle_expires_at.getTime() > now() &&
          x.absolute_expires_at.getTime() > now() &&
          idle.getTime() <= x.absolute_expires_at.getTime() &&
          x.handle_hash !== e,
      );
      if (!s || history.some((entry) => entry.handle_hash === e))
        return ok(false);
      s.state = 'ACTIVE';
      s.generation += 1;
      s.handle_hash = e;
      s.credential_envelope = f;
      s.idle_expires_at = idle;
      s.refresh_attempt = null;
      s.refresh_deadline = null;
      history.push({ handle_hash: e, session_id: a });
      events.push({ user_id: b, session_id: a, kind: 'REFRESHED' });
      return ok(true);
    }
    if (text.includes('bff_revoke_session')) {
      // (hash)
      const entry = history.find((x) => x.handle_hash === a);
      const s = entry && sessions.find((x) => x.id === entry.session_id);
      if (!s || (s.state !== 'ACTIVE' && s.state !== 'REFRESHING'))
        return ok(false);
      s.state = 'REVOKED';
      s.credential_envelope = null;
      s.refresh_attempt = null;
      s.refresh_deadline = null;
      s.terminal_at = new Date(now());
      events.push({ user_id: s.user_id, session_id: s.id, kind: 'REVOKED' });
      return ok(true);
    }
    throw new Error(`unmodelled statement: ${text.slice(0, 60)}`);
  }

  return {
    run,
    sessions,
    events,
    attempts,
    kinds: () => events.map((event) => event.kind),
    created: () => events.filter((event) => event.kind === 'CREATED').length,
  };
}

function stack() {
  const model = bffModel();
  const db = Object.assign(Object.create(PrismaService.prototype), {
    $queryRaw: async (sql: Prisma.Sql) => model.run(sql),
  });
  const crypto = new BffSessionCrypto('k1', [
    {
      id: 'k1',
      handleKey: randomBytes(32),
      encryptionKey: randomBytes(32),
    },
  ]);
  const store = new BffSessionStore(db, crypto);
  const strategy = {
    validateProviderAccessToken: jest.fn(async () => ({
      userId: USER,
      tenant_id: TENANT,
    })),
  };
  const provider = {
    password: jest.fn(async () => TOKENS),
    refresh: jest.fn(async () => TOKENS),
  };
  const authenticator = new BffSessionAuthenticator(store, strategy);
  const lifecycle = new BffSessionLifecycle(
    db,
    store,
    provider,
    strategy,
    authenticator,
    POLICY,
  );
  return { model, store, lifecycle, db, crypto, strategy, provider };
}

const future = (ms: number) => new Date(Date.now() + ms);

describe('ADR-007 pre-principal G-4: effect cardinality for sign-in, refresh and logout', () => {
  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-005 lost refresh response survives store reconstruction; old handle stays refused', async () => {
    const { model, lifecycle, db, crypto } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    const rotated = await lifecycle.refresh(login.handle);
    const reconstructed = new BffSessionStore(db, crypto);
    await expect(reconstructed.load(login.handle)).rejects.toThrow();
    const current = await reconstructed.load(rotated.handle);
    expect(current.binding.generation).toBe(1);
    expect(current.credentials).toEqual(TOKENS);
    expect(model.sessions).toHaveLength(1);
    expect(model.sessions[0].credential_envelope).not.toContain(
      TOKENS.accessToken,
    );
    expect(model.kinds()).toEqual(['CREATED', 'REFRESH_CLAIMED', 'REFRESHED']);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-004 expired login attempt is refused before any session effect', async () => {
    const { model, store } = stack();
    const attempt = await store.beginLogin(USER, future(-1));
    await expect(
      store.create(
        attempt,
        { userId: USER, tenantId: TENANT, scope: 'tenant' },
        TOKENS,
        future(POLICY.idleMs),
        future(POLICY.absoluteMs),
      ),
    ).rejects.toThrow();
    expect(model.sessions).toEqual([]);
    expect(model.events).toEqual([]);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-003 tenant A handle cannot refresh into tenant B', async () => {
    const { model, lifecycle, strategy } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    strategy.validateProviderAccessToken.mockResolvedValueOnce({
      userId: USER,
      tenant_id: 'foreign-tenant',
    });
    await expect(lifecycle.refresh(login.handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(model.sessions[0].state).not.toBe('ACTIVE');
    expect(model.sessions[0].generation).toBe(0);
    expect(model.kinds()).not.toContain('REFRESHED');
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in: one request writes one session and one CREATED event, consuming one attempt', async () => {
    const { model, lifecycle } = stack();

    await lifecycle.passwordLogin(EMAIL, 'pw');

    expect(model.sessions).toHaveLength(1);
    expect(model.kinds()).toEqual(['CREATED']);
    expect(
      [...model.attempts.values()].filter((attempt) => attempt.consumed),
    ).toHaveLength(1);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in replay: a consumed login attempt cannot create a second session', async () => {
    const { model, store } = stack();
    const scope = { userId: USER, tenantId: TENANT, scope: 'tenant' };
    const attempt = await store.beginLogin(USER, future(POLICY.loginAttemptMs));
    await store.create(
      attempt,
      scope,
      TOKENS,
      future(POLICY.idleMs),
      future(POLICY.absoluteMs),
    );

    await expect(
      store.create(
        attempt,
        scope,
        TOKENS,
        future(POLICY.idleMs),
        future(POLICY.absoluteMs),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(model.sessions).toHaveLength(1);
    expect(model.created()).toBe(1);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 distinct password ceremonies declare distinct attempts even with identical credentials (not transport retry deduplication)', async () => {
    const { model, lifecycle } = stack();

    await Promise.all([
      lifecycle.passwordLogin(EMAIL, 'pw'),
      lifecycle.passwordLogin(EMAIL, 'pw'),
    ]);

    expect(model.sessions).toHaveLength(2);
    expect(model.created()).toBe(2);
    expect(model.attempts.size).toBe(2);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-004 concurrent completion of one declared sign-in attempt consumes it once', async () => {
    const { model, store } = stack();
    const attempt = await store.beginLogin(USER, future(POLICY.loginAttemptMs));
    const complete = () =>
      store.create(
        attempt,
        { userId: USER, tenantId: TENANT, scope: 'tenant' },
        TOKENS,
        future(POLICY.idleMs),
        future(POLICY.absoluteMs),
      );
    const results = await Promise.allSettled([complete(), complete()]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect(model.sessions).toHaveLength(1);
    expect(model.kinds()).toEqual(['CREATED']);
    expect(model.attempts.get(attempt)?.consumed).toBe(true);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 refresh: one rotation writes one REFRESH_CLAIMED and one REFRESHED event and advances the generation once', async () => {
    const { model, lifecycle } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    const before = model.events.length;

    await lifecycle.refresh(login.handle);

    expect(model.events.slice(before).map((e) => e.kind)).toEqual([
      'REFRESH_CLAIMED',
      'REFRESHED',
    ]);
    expect(model.sessions[0].generation).toBe(1);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 refresh replay: the superseded handle is refused and writes no second effect', async () => {
    const { model, lifecycle } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    await lifecycle.refresh(login.handle);
    const before = model.events.length;

    await expect(lifecycle.refresh(login.handle)).rejects.toThrow();

    expect(model.events.length).toBe(before);
    expect(model.sessions[0].generation).toBe(1);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 refresh, concurrent: two identical refreshes of one handle yield one rotation; the loser is refused with no effect', async () => {
    const { model, lifecycle } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    const before = model.events.length;

    const results = await Promise.allSettled([
      lifecycle.refresh(login.handle),
      lifecycle.refresh(login.handle),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
    expect(model.events.slice(before).map((e) => e.kind)).toEqual([
      'REFRESH_CLAIMED',
      'REFRESHED',
    ]);
    expect(model.sessions[0].generation).toBe(1);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 logout: one request writes one REVOKED event and clears the session credentials', async () => {
    const { model, lifecycle } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    const before = model.events.length;

    await lifecycle.logout(login.handle);

    expect(model.events.slice(before).map((e) => e.kind)).toEqual(['REVOKED']);
    expect(model.sessions[0].state).toBe('REVOKED');
    expect(model.sessions[0].credential_envelope).toBeNull();
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 logout replay: the same handle again writes no second REVOKED event', async () => {
    const { model, lifecycle } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    await lifecycle.logout(login.handle);
    const before = model.events.length;

    await lifecycle.logout(login.handle);

    expect(model.events.length).toBe(before);
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 logout, concurrent: two identical logouts write one REVOKED event; both calls return', async () => {
    const { model, lifecycle } = stack();
    const login = await lifecycle.passwordLogin(EMAIL, 'pw');
    const before = model.events.length;

    await Promise.all([
      lifecycle.logout(login.handle),
      lifecycle.logout(login.handle),
    ]);

    expect(model.events.slice(before).map((e) => e.kind)).toEqual(['REVOKED']);
  });
});
