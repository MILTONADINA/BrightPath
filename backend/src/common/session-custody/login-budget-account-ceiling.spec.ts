/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123, third round, through the REAL sign-in
 * guard chain over in-memory twins of the durable stores:
 *
 *  B. brute-force bound: familiar addresses (a successful sign-in from the
 *     address in the last 30 days) are governed by their pair budget alone;
 *     every unfamiliar address shares ONE account-wide ceiling of 50 failed
 *     attempts per rolling 24 h (two half-day buckets, sum capped at 25).
 *  A. lockout facts: one address writes at most one fact per ceiling per
 *     window whatever identifiers it names.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Logger } from '@nestjs/common';
import { CHAIN_ENV, loginChain } from './login-chain.spec-helper';
import { LoginBudgetGuard } from './login-budget.guard';
import {
  FAMILIAR_ADDRESS_TTL_MS,
  isFamiliarAddress,
} from './login-familiar-address.helper';
import { liftUnfamiliarCeiling } from './login-ceiling-lift.helper';
import { UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY } from './login-budget.helper';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const HALF_DAY = DAY / 2;
/** A half-day bucket boundary (and so a minute and a 15-minute one). */
const B0 = Math.ceil(Date.UTC(2026, 11, 9, 0, 0, 0) / HALF_DAY) * HALF_DAY;
const OWNER_HOME = '198.51.100.20';
const NEW_PLACE = '198.51.100.77';
const VICTIM = 'head@school.test';
const KEY = Buffer.alloc(32, 7).toString('base64url');
const ENV_KEYS = [
  ...Object.keys(CHAIN_ENV),
  'NODE_ENV',
  'VERCEL',
  'VERCEL_ENV',
  'AUTH_BUDGET_ADDRESS_MEASUREMENT_ID',
];

/** The n-th distinct attacker address (never the owner's). */
const stranger = (n: number) =>
  `100.${64 + Math.floor(n / 65_536)}.${Math.floor(n / 256) % 256}.${n % 256}`;

describe('third round: sign-in budgets, familiar and unfamiliar addresses', () => {
  const saved: Record<string, string | undefined> = {};
  let now = B0;

  beforeEach(() => {
    for (const k of ENV_KEYS) saved[k] = process.env[k];
    for (const k of ENV_KEYS) delete process.env[k];
    Object.assign(process.env, CHAIN_ENV);
    process.env.AUTH_CEREMONY_HASH_KEY = KEY;
    now = B0 + HOUR;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    for (const level of ['log', 'warn', 'error'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    jest.restoreAllMocks();
  });

  describe('B. brute-force bound on one account', () => {
    it('a 1000-address attacker gets at most 25 guesses in an hour, the owner at a familiar address signs in, the owner at a new address is refused and recovery still works', async () => {
      const chain = loginChain();
      // The owner has signed in from home before.
      expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
        admitted: true,
      });
      let guesses = 0;
      const refusers = new Set<string>();
      for (let n = 0; n < 1000; n += 1) {
        now += 3_000;
        const answer = await chain.attempt(stranger(n), VICTIM);
        if (answer.admitted) guesses += 1;
        else refusers.add(`${answer.by}:${answer.status}`);
      }
      expect(guesses).toBe(25);
      // The ceiling, not the address or global ceiling, did the refusing.
      expect([...refusers]).toEqual(['login-budget:429']);
      // The owner at the usual place: wrong password, then right password.
      expect(await chain.attempt(OWNER_HOME, VICTIM)).toEqual({
        admitted: true,
      });
      expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
        admitted: true,
      });
      // The owner on a NEW address during the attack is refused ...
      expect(await chain.attempt(NEW_PLACE, VICTIM, true)).toMatchObject({
        admitted: false,
        by: 'login-budget',
        status: 429,
      });
      // ... and recovery still works from that address (its own counters) ...
      const storage = chain.storage;
      const guard = new LoginBudgetGuard(storage);
      const recovery = new ExecutionContextHost([
        {
          route: { path: '/api/v1/auth/web-session/recovery/start' },
          body: { email: VICTIM },
          ip: NEW_PLACE,
        },
        { setHeader: () => undefined },
      ]);
      await expect(guard.canActivate(recovery)).resolves.toBe(true);
      // ... and completing it lifts the ceiling for that account only.
      await liftUnfamiliarCeiling(storage, VICTIM);
      expect(await chain.attempt(NEW_PLACE, VICTIM, true)).toEqual({
        admitted: true,
      });
    });

    it('no 24 hours ever hold more than 50 admitted guesses, even straddling a bucket boundary', async () => {
      const chain = loginChain({ only: ['login-budget'] });
      const admittedAt: number[] = [];
      let n = 0;
      const burst = async (at: number, count: number) => {
        now = at;
        for (let i = 0; i < count; i += 1) {
          if ((await chain.attempt(stranger(n++), VICTIM)).admitted) {
            admittedAt.push(at);
          }
        }
      };
      // The worst case: spend the whole allowance in the last minute of one
      // bucket, try again right after the boundary, then again a bucket later.
      await burst(B0 + HALF_DAY - 60_000, 100);
      await burst(B0 + HALF_DAY + 60_000, 100);
      await burst(B0 + DAY + 60_000, 100);
      await burst(B0 + DAY + HALF_DAY + 60_000, 100);
      expect(admittedAt.filter((t) => t < B0 + HALF_DAY)).toHaveLength(25);
      for (const start of admittedAt) {
        const inside = admittedAt.filter(
          (t) => t >= start && t < start + DAY,
        ).length;
        expect(inside).toBeLessThanOrEqual(UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY);
      }
      // Four days of one guess every five minutes: the sustained rate is half.
      for (let t = B0 + 3 * DAY; t < B0 + 7 * DAY; t += 300_000) {
        now = t;
        if ((await chain.attempt(stranger(n++), VICTIM)).admitted) {
          admittedAt.push(t);
        }
      }
      for (const start of admittedAt) {
        const inside = admittedAt.filter(
          (t) => t >= start && t < start + DAY,
        ).length;
        expect(inside).toBeLessThanOrEqual(UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY);
      }
      expect(
        admittedAt.filter((t) => t >= B0 + 3 * DAY).length,
      ).toBeLessThanOrEqual(UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY * 2);
    });

    it('a successful sign-in from an unfamiliar address inside its own pair budget is accepted and makes the address familiar', async () => {
      const chain = loginChain();
      for (let i = 0; i < 4; i += 1) await chain.attempt(NEW_PLACE, VICTIM);
      expect(await chain.attempt(NEW_PLACE, VICTIM, true)).toEqual({
        admitted: true,
      });
      // The success gave its own charge back; the four failures stay counted.
      let guesses = 0;
      for (let n = 0; n < 60; n += 1) {
        if ((await chain.attempt(stranger(n), VICTIM)).admitted) guesses += 1;
      }
      expect(guesses).toBe(25 - 4);
      // The address is familiar now: it is not held to the ceiling.
      expect(await chain.attempt(NEW_PLACE, VICTIM, true)).toEqual({
        admitted: true,
      });
    });

    it('a refused request gives its own charge back, so a trickle of refused requests cannot hold the lock up', async () => {
      const chain = loginChain({ only: ['login-budget'] });
      for (let n = 0; n < 25; n += 1) {
        await chain.attempt(stranger(n), VICTIM);
      }
      const before = [...chain.storage.rows.entries()].filter(([k]) =>
        k.startsWith('budget:login:unfamiliar:'),
      );
      for (let n = 25; n < 325; n += 1) {
        expect((await chain.attempt(stranger(n), VICTIM)).admitted).toBe(false);
      }
      const after = [...chain.storage.rows.entries()].filter(([k]) =>
        k.startsWith('budget:login:unfamiliar:'),
      );
      expect(after.map(([, r]) => r.count)).toEqual(
        before.map(([, r]) => r.count),
      );
      expect(after.map(([, r]) => r.count)).toEqual([25]);
      // One roll keeps the full current bucket as the previous one. Tell the
      // caller when the sum actually opens, not just when the bucket changes.
      now = B0 + HALF_DAY - 90_000;
      const refused = await chain.attempt(stranger(999), VICTIM);
      expect(Number(refused.retryAfter)).toBe(HALF_DAY / 1000 + 90);
    });

    it('an unknown account and a known account are indistinguishable from outside', async () => {
      const run = async (account: string, addresses: number) => {
        const chain = loginChain();
        const answers: string[] = [];
        for (let n = 0; n < 40; n += 1) {
          now = B0 + HOUR + n * 1_000;
          const a = await chain.attempt(stranger(addresses + n), account);
          answers.push(`${a.admitted}:${a.by}:${a.status}:${a.retryAfter}`);
        }
        return answers;
      };
      // One account has signed in before (on another address); one does not exist.
      const warm = loginChain();
      await warm.attempt(OWNER_HOME, VICTIM, true);
      const known = await run(VICTIM, 0);
      const unknown = await run('ghost@nowhere.test', 0);
      expect(unknown).toEqual(known);
    });

    it('the familiar marker lives exactly 30 days after the latest success, is a keyed hash, and nothing is familiar without the key', async () => {
      const chain = loginChain();
      await chain.attempt(OWNER_HOME, VICTIM, true);
      const here = { ip: OWNER_HOME };
      expect(await isFamiliarAddress(chain.storage, VICTIM, here)).toBe(true);
      const keys = chain.storage.markerKeys.join('|');
      expect(keys).not.toContain('school');
      expect(keys).not.toContain(OWNER_HOME);
      now += FAMILIAR_ADDRESS_TTL_MS - 1_000;
      expect(await isFamiliarAddress(chain.storage, VICTIM, here)).toBe(true);
      // A later success renews it from that day.
      await chain.attempt(OWNER_HOME, VICTIM, true);
      now += FAMILIAR_ADDRESS_TTL_MS - 1_000;
      expect(await isFamiliarAddress(chain.storage, VICTIM, here)).toBe(true);
      now += 2_000;
      expect(await isFamiliarAddress(chain.storage, VICTIM, here)).toBe(false);
      // Another address is never familiar because this one is.
      expect(
        await isFamiliarAddress(chain.storage, VICTIM, { ip: NEW_PLACE }),
      ).toBe(false);
      // No hash key: no marker is written and no address is familiar.
      delete process.env.AUTH_CEREMONY_HASH_KEY;
      const bare = loginChain({ only: ['login-budget'] });
      await bare.attempt(OWNER_HOME, VICTIM, true);
      expect(bare.storage.markerKeys).toEqual([]);
      expect(await isFamiliarAddress(bare.storage, VICTIM, here)).toBe(false);
    });

    it('only a SUCCESS writes a marker: guesses, unknown accounts and refusals never do', async () => {
      const chain = loginChain();
      for (let n = 0; n < 40; n += 1) {
        await chain.attempt(stranger(n), n % 2 ? VICTIM : `fake-${n}@x.test`);
      }
      expect(chain.storage.markerKeys).toEqual([]);
    });
  });

  describe('A. lockout facts are bounded whatever identifiers an attacker names', () => {
    const facts = () => {
      const rows: Array<{ data: Record<string, unknown> }> = [];
      return {
        rows,
        prisma: {
          control_plane_audit_facts: {
            create: (args: { data: Record<string, unknown> }) => {
              rows.push(args);
              return Promise.resolve({ id: 'f' });
            },
          },
        },
        by: (code: string) => rows.filter((r) => r.data.outcome_code === code),
      };
    };
    const production = () => {
      process.env.NODE_ENV = 'production';
    };

    it('500 fresh identifiers from one address in one window write exactly one address-ceiling fact', async () => {
      production();
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      for (let i = 0; i < 500; i += 1) {
        await chain.attempt('203.0.113.9', `nobody-${i}@example.invalid`);
      }
      expect(f.rows).toHaveLength(1);
      expect(f.by('REFUSED_ADDRESS')).toHaveLength(1);
    });

    it('one address naming 50 accounts and exhausting each pair writes one pair fact, not 50', async () => {
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      for (let a = 0; a < 50; a += 1) {
        for (let i = 0; i < 8; i += 1) {
          await chain.attempt('203.0.113.9', `target-${a}@school.test`);
        }
      }
      expect(f.by('REFUSED_PAIR')).toHaveLength(1);
    });

    it('case and Unicode variants of one account tripping its ceiling write one account fact', async () => {
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      const variants = [
        VICTIM,
        ' HEAD@School.Test ',
        'Head@SCHOOL.test',
        'ｈｅａｄ@school.test',
      ];
      for (let n = 0; n < 120; n += 1) {
        await chain.attempt(stranger(n), variants[n % variants.length]);
      }
      expect(f.by('REFUSED_CEILING')).toHaveLength(1);
    });

    it('N addresses write at most N address facts, N pair facts and one global fact per window, plus one account fact per account that cost the attacker its allowance', async () => {
      production();
      const N = 30;
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      // Every address floods fresh made-up accounts far past the address
      // ceiling in one minute; the platform ceiling trips along the way.
      for (let a = 0; a < N; a += 1) {
        for (let i = 0; i < 130; i += 1) {
          await chain.attempt(stranger(a), `x-${a}-${i}@example.invalid`);
        }
      }
      expect(f.by('REFUSED_ADDRESS').length).toBeLessThanOrEqual(N);
      expect(f.by('REFUSED_PAIR')).toHaveLength(0);
      expect(f.by('REFUSED_GLOBAL').length).toBeLessThanOrEqual(1);
      expect(f.by('REFUSED_CEILING')).toHaveLength(0);
      expect(f.rows.length).toBeLessThanOrEqual(N + 1);
      const sources = f.by('REFUSED_ADDRESS').map((r) => {
        return (r.data.details as { source_hash: string }).source_hash;
      });
      expect(new Set(sources).size).toBe(sources.length);
    });

    it('account facts cost the attacker its allowance: at most one per 25 admitted guesses', async () => {
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      let admitted = 0;
      // 60 made-up accounts, each hit by 30 addresses, one guess per second.
      for (let a = 0; a < 60; a += 1) {
        for (let n = 0; n < 30; n += 1) {
          now += 1_000;
          const r = await chain.attempt(stranger(n), `acct-${a}@school.test`);
          if (r.admitted) admitted += 1;
        }
      }
      expect(f.by('REFUSED_CEILING').length).toBeLessThanOrEqual(
        Math.floor(admitted / 25),
      );
      expect(f.by('REFUSED_CEILING')).toHaveLength(60);
      expect(admitted).toBe(60 * 25);
    });
  });
});
