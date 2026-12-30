import { randomBytes } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
} from '../bff-session-crypto.helper';
import { BffSessionStore } from '../bff-session.store';
import {
  BffSessionLifecycle,
  type BffLifetimePolicy,
} from '../bff-session-lifecycle.helper';

/**
 * Feature 42 US-42.6 / FR-012 / FR-013 (AC BP-SESSION-REFRESH-AC-001,
 * BP-BLUEPRINT-0120-R01-AC-001, BP-BLUEPRINT-0123-R01-AC-001,
 * BP-BLUEPRINT-0126-R01-AC-001, BP-BLUEPRINT-0419-FRESH006-AC-002):
 * two disposable instances (separate BffSessionStore + BffSessionLifecycle
 * objects) share ONE durable session table. Concurrent refresh, a lost
 * provider response, a lost finalize acknowledgement, refresh racing revoke
 * and replay of the old handle must leave exactly one current chain or a
 * terminal fence, never two live successors.
 *
 * The fake database executes the real SQL contracts of
 * supabase/migrations/20260906020000_durable_bff_sessions.sql
 * (bff_read_session, bff_claim_refresh, bff_finish_refresh, bff_fail_refresh,
 * bff_revoke_session) as atomic synchronous steps over shared rows, which is
 * what the per-principal FOR UPDATE lock serialises in Postgres.
 */

const USER = '20000000-0000-4000-8000-000000000001';
const TENANT = '30000000-0000-4000-8000-000000000001';
const SESSION = '10000000-0000-4000-8000-000000000001';
const policy: BffLifetimePolicy = {
  idleMs: 3_600_000,
  absoluteMs: 43_200_000,
  loginAttemptMs: 300_000,
  refreshAttemptMs: 30_000,
};

interface Row {
  id: string;
  user_id: string;
  scope: string;
  tenant_id: string | null;
  generation: number;
  handle_hash: string;
  state: 'ACTIVE' | 'REFRESHING' | 'REAUTH_REQUIRED' | 'REVOKED';
  credential_envelope: string | null;
  idle_expires_at: Date;
  absolute_expires_at: Date;
  refresh_attempt: string | null;
  refresh_deadline: Date | null;
  principal_epoch: number;
}

class SharedSessionDb {
  rows: Row[] = [];
  history: Array<{ handle_hash: string; session_id: string }> = [];
  epochs = new Map<string, number>([[USER, 0]]);
  /** When set, bff_finish_refresh commits and then loses its acknowledgement. */
  loseFinishAck = false;
  calls: string[] = [];

  readonly $queryRaw: jest.Mock = jest.fn(async (query: Prisma.Sql) => {
    // Yield first so two instances genuinely interleave between statements.
    await Promise.resolve();
    return this.execute(query.text, query.values);
  });

  private now(): number {
    return Date.now();
  }

  private execute(text: string, values: unknown[]): unknown {
    // These legacy scenarios model fresh provider tokens; SEC-061 owns replay SQL proof.
    if (text.includes('bff_consume_refresh')) return [{ ok: true }];
    if (text.includes('bff_read_session'))
      return this.read(values[0] as string);
    if (text.includes('bff_claim_refresh'))
      return this.claim(
        values[0] as string,
        values[1] as string,
        values[2] as Date,
      );
    if (text.includes('bff_finish_refresh')) return this.finish(values);
    if (text.includes('bff_fail_refresh')) return this.fail(values);
    if (text.includes('bff_revoke_session'))
      return this.revoke(values[0] as string);
    throw new Error(`unexpected statement: ${text}`);
  }

  private live(row: Row, at = this.now()): boolean {
    return (
      row.idle_expires_at.getTime() > at &&
      row.absolute_expires_at.getTime() > at
    );
  }

  private read(hash: string) {
    this.calls.push('read');
    return this.rows
      .filter(
        (r) =>
          r.handle_hash === hash &&
          r.state === 'ACTIVE' &&
          r.principal_epoch === this.epochs.get(r.user_id) &&
          this.live(r),
      )
      .map((r) => ({ ...r }));
  }

  private claim(hash: string, attempt: string, deadline: Date) {
    this.calls.push('claim');
    const row = this.rows.find((r) => r.handle_hash === hash);
    if (!row || !attempt || deadline.getTime() <= this.now()) return [];
    if (
      row.state !== 'ACTIVE' ||
      row.principal_epoch !== this.epochs.get(row.user_id) ||
      row.idle_expires_at < deadline ||
      row.absolute_expires_at < deadline
    )
      return [];
    row.state = 'REFRESHING';
    row.refresh_attempt = attempt;
    row.refresh_deadline = deadline;
    return [{ ...row }];
  }

  private finish(values: unknown[]) {
    this.calls.push('finish');
    const [session, user, attempt, generation, hash, envelope, idle] =
      values as [string, string, string, number, string, string, Date];
    const at = this.now();
    const row = this.rows.find((r) => r.id === session && r.user_id === user);
    const ok =
      !!row &&
      idle.getTime() > at &&
      row.state === 'REFRESHING' &&
      row.principal_epoch === this.epochs.get(user) &&
      row.generation === generation &&
      row.refresh_attempt === attempt &&
      !!row.refresh_deadline &&
      row.refresh_deadline.getTime() > at &&
      this.live(row, at) &&
      idle <= row.absolute_expires_at &&
      row.handle_hash !== hash &&
      !this.history.some((h) => h.handle_hash === hash);
    if (ok && row) {
      row.state = 'ACTIVE';
      row.generation += 1;
      row.handle_hash = hash;
      row.credential_envelope = envelope;
      row.idle_expires_at = idle;
      row.refresh_attempt = null;
      row.refresh_deadline = null;
      this.history.push({ handle_hash: hash, session_id: session });
    }
    if (this.loseFinishAck) throw new Error('connection reset after commit');
    return [{ ok }];
  }

  private fail(values: unknown[]) {
    this.calls.push('fail');
    const [session, user, attempt, generation] = values as [
      string,
      string,
      string,
      number,
    ];
    const row = this.rows.find((r) => r.id === session && r.user_id === user);
    const ok =
      !!row &&
      row.state === 'REFRESHING' &&
      row.generation === generation &&
      row.refresh_attempt === attempt;
    if (ok && row) {
      row.state = 'REAUTH_REQUIRED';
      row.credential_envelope = null;
      row.refresh_attempt = null;
      row.refresh_deadline = null;
    }
    return [{ ok }];
  }

  private revoke(hash: string) {
    this.calls.push('revoke');
    const entry = this.history.find((h) => h.handle_hash === hash);
    const row = entry && this.rows.find((r) => r.id === entry.session_id);
    const ok = !!row && (row.state === 'ACTIVE' || row.state === 'REFRESHING');
    if (ok && row) {
      row.state = 'REVOKED';
      row.credential_envelope = null;
      row.refresh_attempt = null;
      row.refresh_deadline = null;
    }
    return [{ ok }];
  }

  /** Sessions that can still authenticate or refresh. */
  liveSuccessors(): Row[] {
    return this.rows.filter((r) => r.state === 'ACTIVE' && this.live(r));
  }
}

/** Drain every pending microtask (both instances run until they block). */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('US-42.6 refresh produces one current chain or explicit reauthentication', () => {
  const crypto = new BffSessionCrypto('k1', [
    { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
  ]);
  const binding: BffCredentialBinding = {
    sessionId: SESSION,
    userId: USER,
    scope: 'tenant',
    tenantId: TENANT,
    generation: 0,
  };
  let db: SharedSessionDb;
  let handle: string;
  let provider: { password: jest.Mock; refresh: jest.Mock };

  function seed(): void {
    db = new SharedSessionDb();
    const created = crypto.createHandle();
    handle = created.handle;
    const now = Date.now();
    db.rows.push({
      id: SESSION,
      user_id: USER,
      scope: 'tenant',
      tenant_id: TENANT,
      generation: 0,
      handle_hash: created.digest,
      state: 'ACTIVE',
      credential_envelope: crypto.encrypt(
        { accessToken: 'old-access', refreshToken: 'old-refresh-canary' },
        binding,
      ),
      idle_expires_at: new Date(now + policy.idleMs),
      absolute_expires_at: new Date(now + policy.absoluteMs),
      refresh_attempt: null,
      refresh_deadline: null,
      principal_epoch: 0,
    });
    db.history.push({ handle_hash: created.digest, session_id: SESSION });
  }

  /** One disposable instance: its own store, lifecycle and authenticator. */
  function instance() {
    const store = new BffSessionStore(db, crypto);
    const strategy = {
      validateProviderAccessToken: jest.fn(async () => ({
        userId: USER,
        sub: USER,
        tenant_id: TENANT,
      })),
    };
    const authenticator = {
      // The real authenticator re-reads custody; an old or fenced handle fails.
      authenticate: jest.fn(async (h: string) => {
        await store.load(h);
        return { userId: USER, tenant_id: TENANT, role: 'teacher' };
      }),
    };
    const lifecycle = new BffSessionLifecycle(
      db,
      store,
      provider,
      strategy as never,
      authenticator as never,
      policy,
    );
    return { store, lifecycle };
  }

  beforeEach(() => {
    provider = { password: jest.fn(), refresh: jest.fn() };
    seed();
  });

  it('two instances refreshing concurrently yield exactly one successor; the loser is denied without provider I/O', async () => {
    provider.refresh.mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    });
    const a = instance();
    const b = instance();

    const results = await Promise.allSettled([
      a.lifecycle.refresh(handle),
      b.lifecycle.refresh(handle),
    ]);

    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r) => r.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      UnauthorizedException,
    );
    // Only one claim reached the provider: a refresh token is consumed once.
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    expect(db.liveSuccessors()).toHaveLength(1);
    expect(db.rows[0].generation).toBe(1);

    const successor = (won[0] as PromiseFulfilledResult<{ handle: string }>)
      .value.handle;
    expect(successor).not.toBe(handle);
    // The old handle can neither authenticate nor refresh again.
    await expect(a.store.load(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(b.lifecycle.refresh(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    // The successor is the one current chain.
    await expect(b.store.load(successor)).resolves.toMatchObject({
      binding: { generation: 1, sessionId: SESSION },
    });
  });

  it('a lost provider response fences the chain terminally and the retry never replays the consumed token', async () => {
    provider.refresh.mockRejectedValue(
      new Error('socket hang up (response lost)'),
    );
    const a = instance();
    const b = instance();

    await expect(a.lifecycle.refresh(handle)).rejects.toThrow();
    expect(db.rows[0].state).toBe('REAUTH_REQUIRED');
    expect(db.rows[0].credential_envelope).toBeNull();
    expect(db.liveSuccessors()).toHaveLength(0);

    // The client retries on another instance: generic reauthentication, no
    // second provider exchange and no raw fallback path.
    await expect(b.lifecycle.refresh(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    expect(provider.refresh).toHaveBeenCalledWith('old-refresh-canary', USER);
  });

  it('concurrent refresh with the provider response lost on the winner leaves a terminal fence, not two chains', async () => {
    const gate = deferred<{ accessToken: string; refreshToken: string }>();
    provider.refresh.mockReturnValue(gate.promise);
    const a = instance();
    const b = instance();

    const racing = Promise.allSettled([
      a.lifecycle.refresh(handle),
      b.lifecycle.refresh(handle),
    ]);
    // Let both instances reach their claim before the provider answers.
    await settle();
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    gate.reject(new Error('provider timeout'));
    const results = await racing;

    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    expect(db.rows[0].state).toBe('REAUTH_REQUIRED');
    expect(db.liveSuccessors()).toHaveLength(0);
  });

  it('a finalize that commits but loses its acknowledgement revokes through history; no successor stays live', async () => {
    provider.refresh.mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    });
    db.loseFinishAck = true;
    const a = instance();

    await expect(a.lifecycle.refresh(handle)).rejects.toThrow();
    // Finalization committed (generation 1) but the caller never received the
    // new handle; the old-handle revoke ends the session instead of leaving an
    // orphaned live successor.
    expect(db.rows[0].generation).toBe(1);
    expect(db.rows[0].state).toBe('REVOKED');
    expect(db.rows[0].credential_envelope).toBeNull();
    expect(db.liveSuccessors()).toHaveLength(0);
  });

  it('refresh racing a revoke on another instance: revocation wins over late finalization', async () => {
    const gate = deferred<{ accessToken: string; refreshToken: string }>();
    provider.refresh.mockReturnValue(gate.promise);
    const a = instance();
    const b = instance();

    const refreshing = a.lifecycle.refresh(handle);
    await settle();
    expect(db.rows[0].state).toBe('REFRESHING');

    await b.lifecycle.logout(handle);
    expect(db.rows[0].state).toBe('REVOKED');

    gate.resolve({ accessToken: 'late-access', refreshToken: 'late-refresh' });
    await expect(refreshing).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.rows[0].state).toBe('REVOKED');
    expect(db.rows[0].generation).toBe(0);
    expect(db.liveSuccessors()).toHaveLength(0);
  });

  it('ciphertext moved to another generation fails authentication', async () => {
    const a = instance();
    // Swap: present the generation-0 envelope as if it were generation 1.
    db.rows[0].generation = 1;
    await expect(a.store.load(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(a.lifecycle.refresh(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(provider.refresh).not.toHaveBeenCalled();
  });
});
