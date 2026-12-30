/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123 attack proofs, through the REAL sign-in
 * guard chain (pre-gate, global login budget, durable password budget, feature-55
 * origin/target budget, release interceptor) over in-memory store twins.
 * Round 1b AE-U1 (platform-wide denial from one address) and AE-01 / SEC-047
 * (anonymous lockout of a named account).
 */
import { Logger } from '@nestjs/common';
import { ProductionSignalService } from '../../audit/production-signal.service';
import { CHAIN_ENV, loginChain } from './login-chain.spec-helper';

const MINUTE = 60_000;
/** A minute boundary + 1 s, so fixed minute windows cannot roll mid-test. */
const T0 =
  Math.ceil(Date.UTC(2026, 11, 8, 10, 0, 0) / (15 * MINUTE)) * 15 * MINUTE +
  1000;
const ATTACKER = '203.0.113.9';
const OWNER_HOME = '198.51.100.20';
const VICTIM = 'head@school.test';

const KEYS = [
  ...Object.keys(CHAIN_ENV),
  'NODE_ENV',
  'VERCEL',
  'VERCEL_ENV',
  'AUTH_BUDGET_ADDRESS_MEASUREMENT_ID',
  'RELEASE_PREGATE_LIMIT',
  'RELEASE_PREGATE_TTL_MS',
];

describe('CTO-LOGIN-BUDGET-001 sign-in budgets through the real guard chain', () => {
  const saved: Record<string, string | undefined> = {};
  let now = T0;

  beforeEach(() => {
    for (const k of KEYS) saved[k] = process.env[k];
    for (const k of KEYS) delete process.env[k];
    Object.assign(process.env, CHAIN_ENV);
    now = T0;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    for (const level of ['log', 'warn', 'error'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  });

  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    jest.restoreAllMocks();
  });

  /** A production-identified runtime whose pre-gate is boot-valid but wide. */
  function production(): void {
    process.env.NODE_ENV = 'production';
    // Boot-valid (INV-SEC-080): 1000/min >= the 60/min login source budget.
    process.env.RELEASE_PREGATE_LIMIT = '1000';
    process.env.RELEASE_PREGATE_TTL_MS = '60000';
  }

  it('AE-U1: one address flooding made-up accounts cannot refuse a valid sign-in from another address', async () => {
    production();
    const chain = loginChain({ pregate: true });
    // 400 requests in the same minute, each naming a different made-up account.
    for (let i = 0; i < 400; i += 1) {
      await chain.attempt(ATTACKER, `nobody-${i}@example.invalid`);
    }
    const owner = await chain.attempt(OWNER_HOME, VICTIM, true);
    expect(owner).toEqual({ admitted: true });
  });

  it('AE-U1: refused attempts do not spend the global circuit breaker (only admitted volume counts)', async () => {
    production();
    const chain = loginChain({ pregate: true });
    for (let i = 0; i < 400; i += 1) {
      await chain.attempt(ATTACKER, `nobody-${i}@example.invalid`);
    }
    const global = [...chain.storage.rows.entries()].find(([k]) =>
      k.startsWith('budget:login:global|'),
    );
    // The address ceiling (60/min) refused the rest before the global counter.
    expect(global?.[1].count).toBeLessThanOrEqual(60);
  });

  // Each layer must hold on its own: the cross-layer give-back must not be the
  // only thing standing between one address and the global breaker.
  it('AE-U1 (global login budget alone): one address flooding made-up accounts cannot spend the global circuit breaker', async () => {
    production();
    const chain = loginChain({ only: ['login-budget'] });
    for (let i = 0; i < 400; i += 1) {
      await chain.attempt(ATTACKER, `nobody-${i}@example.invalid`);
    }
    expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
      admitted: true,
    });
  });

  it('AE-U1: a platform-wide volume still trips the global circuit breaker', async () => {
    production();
    process.env.AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE = '30';
    process.env.AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE = '20';
    process.env.AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT = '30';
    process.env.AUTH_PASSWORD_LOGIN_SOURCE_LIMIT = '20';
    const chain = loginChain({ pregate: true });
    let refusedByGlobal = 0;
    for (let a = 0; a < 5; a += 1) {
      for (let i = 0; i < 15; i += 1) {
        const r = await chain.attempt(
          `192.0.2.${a + 1}`,
          `x-${a}-${i}@example.invalid`,
        );
        if (!r.admitted && r.by === 'login-budget') refusedByGlobal += 1;
      }
    }
    expect(refusedByGlobal).toBeGreaterThan(0);
  });

  it('AE-01: six wrong attempts from one address cannot stop the owner signing in from another', async () => {
    const chain = loginChain();
    for (let i = 0; i < 12; i += 1) await chain.attempt(ATTACKER, VICTIM);
    // The attacker is refused for its own (account, address) pair ...
    const attacker = await chain.attempt(ATTACKER, VICTIM);
    expect(attacker).toMatchObject({ admitted: false, status: 429 });
    // ... and the owner, with the right password, is not.
    expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
      admitted: true,
    });
  });

  it('AE-01: Retry-After reports the true remaining time, not the window length', async () => {
    const chain = loginChain();
    // A familiar source has only the short pair lock. Unfamiliar sources also
    // need a truthful opening for the longer sub-budget (SEC-090).
    expect(await chain.attempt(ATTACKER, VICTIM, true)).toEqual({
      admitted: true,
    });
    for (let i = 0; i < 6; i += 1) await chain.attempt(ATTACKER, VICTIM);
    const first = await chain.attempt(ATTACKER, VICTIM);
    expect(Number(first.retryAfter)).toBeLessThanOrEqual(900);
    now += 450_000;
    const later = await chain.attempt(ATTACKER, VICTIM);
    expect(later.admitted).toBe(false);
    expect(Number(later.retryAfter)).toBeLessThanOrEqual(450);
    expect(Number(later.retryAfter)).toBeGreaterThan(0);
  });

  it('AE-01: attempts spread over a few addresses do not lock the account below the unfamiliar-address ceiling', async () => {
    const chain = loginChain();
    for (let i = 0; i < 20; i += 1) {
      await chain.attempt(`203.0.113.${i + 10}`, VICTIM);
    }
    expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
      admitted: true,
    });
  });

  it('AE-01: the unfamiliar-address ceiling (25 per two half-days) stops distributed guessing', async () => {
    const chain = loginChain();
    let admitted = 0;
    let refusedBy = '';
    for (let i = 0; i < 130; i += 1) {
      const r = await chain.attempt(
        `10.${Math.floor(i / 200)}.${i % 200}.1`,
        VICTIM,
      );
      if (r.admitted) admitted += 1;
      else refusedBy = r.by ?? '';
    }
    expect(admitted).toBe(25);
    expect(refusedBy).toBe('login-budget');
  });

  it('CTO-LOGIN-BUDGET-001: successful sign-ins never consume a budget', async () => {
    const chain = loginChain();
    for (let i = 0; i < 9; i += 1) {
      expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
        admitted: true,
      });
    }
  });

  it('INV-SEC-123: attempts a narrower budget refused leave the wider address and global counters alone', async () => {
    const chain = loginChain();
    for (let i = 0; i < 5; i += 1) await chain.attempt(ATTACKER, VICTIM);
    const before = JSON.stringify(
      [...chain.storage.rows.entries()].filter(
        ([k]) => k.includes(':addr:') || k.includes(':global'),
      ),
    );
    for (let i = 0; i < 50; i += 1) await chain.attempt(ATTACKER, VICTIM);
    const after = JSON.stringify(
      [...chain.storage.rows.entries()].filter(
        ([k]) => k.includes(':addr:') || k.includes(':global'),
      ),
    );
    expect(after).toBe(before);
    // A second user behind the same address is unaffected.
    expect(await chain.attempt(ATTACKER, 'other@school.test', true)).toEqual({
      admitted: true,
    });
  });

  it('AE-U1 (durable password budget alone): one address flooding made-up accounts cannot spend the global breaker either', async () => {
    production();
    // Source budget 60/min (planning) below a global of 70: only admitted
    // attempts may reach the global counter.
    process.env.AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT = '70';
    const chain = loginChain({ only: ['password-login-budget'] });
    for (let i = 0; i < 400; i += 1) {
      await chain.attempt(ATTACKER, `nobody-${i}@example.invalid`);
    }
    expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
      admitted: true,
    });
  });

  it('CTO-LOGIN-BUDGET-001: a lockout is counted on the operator signal, by dimension only', async () => {
    const signals = new ProductionSignalService();
    const chain = loginChain({ signals });
    for (let i = 0; i < 7; i += 1) await chain.attempt(ATTACKER, VICTIM);
    const series = signals
      .snapshot()
      .signals.filter((x) => x.name === 'abuse_budget_denied_total');
    expect(series).toHaveLength(1);
    expect(series[0].labels).toEqual({
      operation_class: 'auth',
      dimension: 'origin_target',
    });
    expect(series[0].count).toBe(2);
    expect(JSON.stringify(series)).not.toContain('school.test');
  });

  // Shared-address availability (a school behind one address) vs the brake on
  // failing attempts, for the feature-55 `auth.login` layer on its own.
  describe('auth.login origin/target budget (layer 3)', () => {
    it('40 different valid accounts signing in from one address inside the window are all accepted', async () => {
      const chain = loginChain();
      for (let i = 0; i < 40; i += 1) {
        expect(
          await chain.attempt('203.0.113.50', `staff-${i}@school.test`, true),
        ).toEqual({ admitted: true });
      }
    });

    it('one account signing in successfully far past the origin/target threshold is never refused', async () => {
      const chain = loginChain({ only: ['abuse-budget'] });
      for (let i = 0; i < 25; i += 1) {
        expect(await chain.attempt(OWNER_HOME, VICTIM, true)).toEqual({
          admitted: true,
        });
      }
    });

    it('failing attempts from one address for one account are still refused at the documented threshold (10 per 900 s)', async () => {
      const chain = loginChain({ only: ['abuse-budget'] });
      const answers = [];
      for (let i = 0; i < 12; i += 1) {
        answers.push(await chain.attempt(ATTACKER, VICTIM));
      }
      expect(answers.slice(0, 10).every((a) => a.admitted)).toBe(true);
      expect(
        answers.slice(10).every((a) => !a.admitted && a.by === 'abuse-budget'),
      ).toBe(true);
    });

    it('a failing run from one address does not refuse the 40-account class once its failures stop counting beyond the address ceiling', async () => {
      const chain = loginChain();
      // The attacker spends the address ceiling with failures (60 per minute at
      // planning values): the residual cost of denying one shared address.
      for (let i = 0; i < 60; i += 1) {
        await chain.attempt('203.0.113.50', `guess-${i}@example.invalid`);
      }
      const refused = await chain.attempt(
        '203.0.113.50',
        'staff-1@school.test',
        true,
      );
      expect(refused.admitted).toBe(false);
      // ... and only for that address: the same staff member elsewhere signs in.
      expect(
        await chain.attempt(OWNER_HOME, 'staff-1@school.test', true),
      ).toEqual({
        admitted: true,
      });
    });
  });

  describe('platform-level lockout record', () => {
    const KEY = Buffer.alloc(32, 9).toString('base64url');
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
      };
    };

    it('the first refusal of a pair, and of the identifier ceiling, writes one platform fact with keyed hashes only', async () => {
      process.env.AUTH_CEREMONY_HASH_KEY = KEY;
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      for (let i = 0; i < 12; i += 1) await chain.attempt(ATTACKER, VICTIM);
      expect(f.rows).toHaveLength(1);
      const data = f.rows[0].data;
      expect(data).toMatchObject({
        action: 'auth.budget_ceiling_tripped',
        resource_type: 'login_budget',
        outcome_code: 'REFUSED_PAIR',
        actor_id: null,
      });
      const details = data.details as Record<string, unknown>;
      expect(details.identifier_hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(details.source_hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const text = JSON.stringify(data);
      expect(text).not.toContain('school.test');
      expect(text).not.toContain(ATTACKER);
      // Same account, different spelling: one correlatable hash.
      const again = facts();
      const other = loginChain({
        only: ['login-budget'],
        prisma: again.prisma,
      });
      for (let i = 0; i < 7; i += 1) {
        await other.attempt(ATTACKER, ' HEAD@School.Test ');
      }
      expect(
        (again.rows[0].data.details as Record<string, unknown>).identifier_hash,
      ).toBe(details.identifier_hash);
    });

    it('the identifier ceiling trip across many addresses is recorded once per window', async () => {
      process.env.AUTH_CEREMONY_HASH_KEY = KEY;
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      for (let i = 0; i < 120; i += 1) {
        await chain.attempt(`10.${Math.floor(i / 200)}.${i % 200}.1`, VICTIM);
      }
      const ceilingFacts = f.rows.filter(
        (r) => r.data.outcome_code === 'REFUSED_CEILING',
      );
      expect(ceilingFacts).toHaveLength(1);
    });

    it('without the hash key the fact still lands, carrying no hashes; a failing writer never changes the answer', async () => {
      delete process.env.AUTH_CEREMONY_HASH_KEY;
      const f = facts();
      const chain = loginChain({ only: ['login-budget'], prisma: f.prisma });
      for (let i = 0; i < 7; i += 1) await chain.attempt(ATTACKER, VICTIM);
      expect(f.rows[0].data.details).toMatchObject({
        identifier_hash: null,
        source_hash: null,
      });
      const broken = loginChain({
        only: ['login-budget'],
        prisma: {
          control_plane_audit_facts: {
            create: () => Promise.reject(new Error('db down')),
          },
        },
      });
      let last;
      for (let i = 0; i < 7; i += 1)
        last = await broken.attempt(ATTACKER, VICTIM);
      expect(last).toMatchObject({ admitted: false, status: 429 });
    });
  });
});
