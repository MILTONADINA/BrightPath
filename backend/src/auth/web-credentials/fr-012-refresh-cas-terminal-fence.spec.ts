import { randomBytes, randomUUID } from 'node:crypto';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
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
import { BffProviderExchange } from '../bff-provider-exchange.helper';

/**
 * Feature 42 FR-012 (BP-SESSION-REFRESH-001; AC BP-BLUEPRINT-0120-R01-AC-001,
 * BP-BLUEPRINT-0123-R01-AC-001, BP-BLUEPRINT-0126-R01-AC-001).
 *
 * Complements us-42-6-refresh-one-chain.spec.ts (concurrency, lost ack,
 * revoke race, ciphertext swap) with the per-clause contract:
 * - ACTIVE -> REFRESHING generation/attempt CAS happens before provider I/O;
 * - only the exact attempt (and generation, and unexpired lease) finalizes;
 * - handle digest and encrypted generation rotate in one statement;
 * - a failed or ambiguous provider exchange is a terminal fence (reauth);
 * - an expired lease never re-sends the possibly consumed refresh token;
 * - there is no fallback/raw HTTP replay of the refresh grant.
 */

const USER = '20000000-0000-4000-8000-000000000012';
const TENANT = '30000000-0000-4000-8000-000000000012';
const SESSION = '10000000-0000-4000-8000-000000000012';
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

/** Mirrors the SQL contracts of 20260906020000_durable_bff_sessions.sql. */
class FenceDb {
  row!: Row;
  history: string[] = [];
  log: Array<{ op: string; values: unknown[] }> = [];
  readonly $queryRaw = jest.fn(async (query: Prisma.Sql) => {
    await Promise.resolve();
    return this.exec(query.text, query.values);
  });

  private live(at = Date.now()) {
    return (
      this.row.idle_expires_at.getTime() > at &&
      this.row.absolute_expires_at.getTime() > at
    );
  }

  private exec(text: string, values: unknown[]): unknown {
    const r = this.row;
    const op = /bff_[a-z_]+/.exec(text)?.[0] ?? 'other';
    this.log.push({ op, values });
    // Fresh-token acknowledgement; replay semantics are exercised with real SQL in SEC-061.
    if (op === 'bff_consume_refresh') return [{ ok: true }];
    if (op === 'bff_read_session')
      return r.handle_hash === values[0] && r.state === 'ACTIVE' && this.live()
        ? [{ ...r }]
        : [];
    if (op === 'bff_claim_refresh') {
      const [hash, attempt, deadline] = values as [string, string, Date];
      if (
        r.handle_hash !== hash ||
        r.state !== 'ACTIVE' ||
        deadline.getTime() <= Date.now() ||
        r.idle_expires_at < deadline
      )
        return [];
      Object.assign(r, {
        state: 'REFRESHING',
        refresh_attempt: attempt,
        refresh_deadline: deadline,
      });
      return [{ ...r }];
    }
    if (op === 'bff_finish_refresh') {
      const [session, user, attempt, generation, hash, envelope, idle] =
        values as [string, string, string, number, string, string, Date];
      const ok =
        r.id === session &&
        r.user_id === user &&
        r.state === 'REFRESHING' &&
        r.generation === generation &&
        r.refresh_attempt === attempt &&
        !!r.refresh_deadline &&
        r.refresh_deadline.getTime() > Date.now() &&
        this.live() &&
        r.handle_hash !== hash &&
        !this.history.includes(hash);
      if (ok) {
        Object.assign(r, {
          state: 'ACTIVE',
          generation: r.generation + 1,
          handle_hash: hash,
          credential_envelope: envelope,
          idle_expires_at: idle,
          refresh_attempt: null,
          refresh_deadline: null,
        });
        this.history.push(hash);
      }
      return [{ ok }];
    }
    if (op === 'bff_fail_refresh') {
      const [session, user, attempt, generation] = values as [
        string,
        string,
        string,
        number,
      ];
      const ok =
        r.id === session &&
        r.user_id === user &&
        r.state === 'REFRESHING' &&
        r.generation === generation &&
        r.refresh_attempt === attempt;
      if (ok)
        Object.assign(r, {
          state: 'REAUTH_REQUIRED',
          credential_envelope: null,
          refresh_attempt: null,
          refresh_deadline: null,
        });
      return [{ ok }];
    }
    if (op === 'bff_revoke_session') {
      const ok =
        this.history.includes(values[0] as string) &&
        (r.state === 'ACTIVE' || r.state === 'REFRESHING');
      if (ok)
        Object.assign(r, {
          state: 'REVOKED',
          credential_envelope: null,
          refresh_attempt: null,
          refresh_deadline: null,
        });
      return [{ ok }];
    }
    throw new Error(`unexpected statement: ${text}`);
  }
}

describe('FR-012 refresh CAS and terminal fence', () => {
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
  let db: FenceDb;
  let handle: string;
  let order: string[];
  let provider: { password: jest.Mock; refresh: jest.Mock };
  let store: BffSessionStore;
  let lifecycle: BffSessionLifecycle;

  beforeEach(() => {
    db = new FenceDb();
    order = [];
    const created = crypto.createHandle();
    handle = created.handle;
    const now = Date.now();
    db.row = {
      id: SESSION,
      user_id: USER,
      scope: 'tenant',
      tenant_id: TENANT,
      generation: 0,
      handle_hash: created.digest,
      state: 'ACTIVE',
      credential_envelope: crypto.encrypt(
        { accessToken: 'old-access', refreshToken: 'consumable-refresh' },
        binding,
      ),
      idle_expires_at: new Date(now + policy.idleMs),
      absolute_expires_at: new Date(now + policy.absoluteMs),
      refresh_attempt: null,
      refresh_deadline: null,
      principal_epoch: 0,
    };
    db.history.push(created.digest);
    const originalExec = db.$queryRaw.getMockImplementation()!;
    db.$queryRaw.mockImplementation(async (q: Prisma.Sql) => {
      const op = /bff_[a-z_]+/.exec(q.text)?.[0];
      if (op) order.push(op);
      return originalExec(q);
    });
    provider = {
      password: jest.fn(),
      refresh: jest.fn(async () => {
        order.push('provider.refresh');
        return { accessToken: 'new-access', refreshToken: 'new-refresh' };
      }),
    };
    store = new BffSessionStore(db, crypto);
    lifecycle = new BffSessionLifecycle(
      db,
      store,
      provider,
      {
        validateProviderAccessToken: jest.fn(async () => ({
          userId: USER,
          tenant_id: TENANT,
        })),
      } as never,
      {
        authenticate: jest.fn(async (h: string) => {
          await store.load(h);
          return { userId: USER, tenant_id: TENANT };
        }),
      } as never,
      policy,
    );
  });

  it('claims ACTIVE -> REFRESHING before any provider I/O', async () => {
    await lifecycle.refresh(handle);
    const claim = order.indexOf('bff_claim_refresh');
    const exchange = order.indexOf('provider.refresh');
    expect(claim).toBeGreaterThan(-1);
    expect(exchange).toBeGreaterThan(claim);
    expect(order.indexOf('bff_finish_refresh')).toBeGreaterThan(exchange);
    expect(provider.refresh).toHaveBeenCalledWith('consumable-refresh', USER);
  });

  it('a lost CAS (row no longer ACTIVE) never reaches the provider', async () => {
    db.row.state = 'REFRESHING';
    db.row.refresh_attempt = randomUUID();
    db.row.refresh_deadline = new Date(Date.now() + 30_000);
    await expect(lifecycle.refresh(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(provider.refresh).not.toHaveBeenCalled();
  });

  it('finalizes only the exact attempt and generation', async () => {
    const claim = await store.claimRefresh(
      handle,
      new Date(Date.now() + 30_000),
    );
    const creds = { accessToken: 'n', refreshToken: 'n' };
    await expect(
      store.finishRefresh(
        { ...claim, attemptId: randomUUID() },
        creds,
        new Date(Date.now() + 60_000),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      store.finishRefresh(
        { ...claim, binding: { ...claim.binding, generation: 7 } },
        creds,
        new Date(Date.now() + 60_000),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.row.state).toBe('REFRESHING');
    expect(db.row.generation).toBe(0);
    await expect(
      store.finishRefresh(claim, creds, new Date(Date.now() + 60_000)),
    ).resolves.toMatchObject({ binding: { generation: 1 } });
  });

  it('rotates the handle digest and encrypted generation in one statement', async () => {
    const oldHash = db.row.handle_hash;
    const oldEnvelope = db.row.credential_envelope;
    const result = await lifecycle.refresh(handle);
    const finishes = db.log.filter((e) => e.op === 'bff_finish_refresh');
    expect(finishes).toHaveLength(1);
    const [, , , generation, hash, envelope] = finishes[0].values;
    expect(generation).toBe(0);
    expect(hash).toBe(crypto.digestHandle(result.handle));
    expect(db.row.handle_hash).toBe(hash);
    expect(db.row.credential_envelope).toBe(envelope);
    expect(db.row.handle_hash).not.toBe(oldHash);
    expect(db.row.credential_envelope).not.toBe(oldEnvelope);
    expect(db.row.generation).toBe(1);
    // The new envelope is bound to generation 1, never to generation 0.
    expect(
      crypto.decrypt(db.row.credential_envelope!, {
        ...binding,
        generation: 1,
      }),
    ).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    expect(() =>
      crypto.decrypt(db.row.credential_envelope!, binding),
    ).toThrow();
    await expect(store.load(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it.each([
    ['provider rejected', new UnauthorizedException()],
    ['ambiguous timeout / lost response', new ServiceUnavailableException()],
    ['transport reset', new Error('socket hang up')],
  ])(
    '%s leaves a terminal fence requiring reauthentication',
    async (_l, err) => {
      provider.refresh.mockRejectedValueOnce(err);
      await expect(lifecycle.refresh(handle)).rejects.toBeDefined();
      expect(db.row.state).toBe('REAUTH_REQUIRED');
      expect(db.row.credential_envelope).toBeNull();
      await expect(lifecycle.refresh(handle)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(store.load(handle)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      // No retry or fallback replay of the possibly consumed refresh token.
      expect(provider.refresh).toHaveBeenCalledTimes(1);
    },
  );

  it('an expired lease never re-sends the consumed refresh token', async () => {
    await store.claimRefresh(handle, new Date(Date.now() + 30_000));
    db.row.refresh_deadline = new Date(Date.now() - 1); // lease timed out
    await expect(lifecycle.refresh(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      store.claimRefresh(handle, new Date(Date.now() + 30_000)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(provider.refresh).not.toHaveBeenCalled();
    expect(db.row.state).toBe('REFRESHING');
  });

  it('a claim whose lease expired cannot finalize', async () => {
    const claim = await store.claimRefresh(
      handle,
      new Date(Date.now() + 30_000),
    );
    db.row.refresh_deadline = new Date(Date.now() - 1);
    await expect(
      store.finishRefresh(
        claim,
        { accessToken: 'n', refreshToken: 'n' },
        new Date(Date.now() + 60_000),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.row.generation).toBe(0);
  });

  it('the provider adapter sends the refresh grant exactly once on failure', async () => {
    const transport = jest.fn(async () => {
      throw new Error('connection reset');
    });
    const exchange = new BffProviderExchange(
      'https://provider.example',
      'sandbox-key',
      1000,
      transport as unknown as typeof fetch,
    );
    await expect(exchange.refresh('consumable-refresh')).rejects.toBeDefined();
    expect(transport).toHaveBeenCalledTimes(1);
    const init = (transport.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(init.redirect).toBe('error');
  });

  it('BP-SESSION-REFRESH-001 FR-012: refresh claims before provider I/O, rotates handle and ciphertext together, and a failed provider exchange is a terminal fence without replay', async () => {
    const oldHash = db.row.handle_hash;
    const result = await lifecycle.refresh(handle);
    expect(order.indexOf('bff_claim_refresh')).toBeLessThan(
      order.indexOf('provider.refresh'),
    );
    expect(order.indexOf('provider.refresh')).toBeLessThan(
      order.indexOf('bff_finish_refresh'),
    );
    expect(db.row.handle_hash).toBe(crypto.digestHandle(result.handle));
    expect(db.row.handle_hash).not.toBe(oldHash);
    expect(db.row.generation).toBe(1);
    expect(() =>
      crypto.decrypt(db.row.credential_envelope!, binding),
    ).toThrow();
    await expect(store.load(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // ambiguous provider exchange on the new handle: terminal fence, single send
    provider.refresh.mockClear();
    provider.refresh.mockRejectedValueOnce(new ServiceUnavailableException());
    await expect(lifecycle.refresh(result.handle)).rejects.toBeDefined();
    expect(db.row.state).toBe('REAUTH_REQUIRED');
    expect(db.row.credential_envelope).toBeNull();
    await expect(lifecycle.refresh(result.handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(provider.refresh).toHaveBeenCalledTimes(1);
  });
});
