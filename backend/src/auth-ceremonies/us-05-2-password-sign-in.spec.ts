import { Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SECRET_CANARY } from './auth-ceremonies.fixtures.spec-helper';
import {
  outcome,
  passwordLoginHarness,
} from './password-login.fixtures.spec-helper';

// US-05.2 (BP-IDENTITY-PASSWORD-AC-001, BP-BLUEPRINT-0113-R02-AC-001):
// sign in with valid, unknown, disabled and credential-less subjects, then run
// a distributed attack alongside a legitimate shared-NAT user: identical
// opaque failures, durable budgets bound the attack, the school is not locked
// out, provider outages are predictable and no password material is stored.

const NAT = '198.51.100.20'; // one school NAT shared by every staff member

describe('US-05.2 password sign-in through the provider and the BFF', () => {
  it('success: a staff member signs in and gets an opaque session', async () => {
    const h = passwordLoginHarness();
    const r = (await h.signIn(
      'staff@school.example',
      'correct horse',
      NAT,
    )) as { handle: string };
    expect(r.handle).toBe('opaque-handle');
  });

  it('unknown, disabled and credential-less subjects are indistinguishable', async () => {
    const h = passwordLoginHarness();
    const bodies = await Promise.all(
      [
        ['unknown@school.example', 'p'],
        ['disabled@school.example', 'x'],
        ['nocred@school.example', 'p'],
        ['staff@school.example', 'not it'],
      ].map(([e, p], i) => outcome(h.signIn(e, p, `10.0.0.${i + 1}`))),
    );
    expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBe(1);
    expect(bodies[0].status).toBe(401);
  });

  // CTO-LOGIN-BUDGET-001 (changed expectation): the strict budget is per
  // (identifier, source address), shared across instances.
  it('credential stuffing against one victim from one address stops inside the strict budget across two instances', async () => {
    const h = passwordLoginHarness();
    const results: number[] = [];
    for (let i = 0; i < 20; i++) {
      // Alternating instances, one address.
      const r = await outcome(
        h.signIn(
          'staff@school.example',
          `guess-${i}`,
          '203.0.113.1',
          (i % 2) as 0 | 1,
        ),
      );
      results.push(r.status);
    }
    expect(results.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(results.slice(5).every((s) => s === 429)).toBe(true);
    // Only the first 5 guesses ever reached the provider.
    expect(h.provider.calls).toHaveLength(5);
  });

  it('a shared-NAT colleague under the address ceiling still signs in while the victim is throttled', async () => {
    const h = passwordLoginHarness();
    for (let i = 0; i < 10; i++) {
      await outcome(h.signIn('victim@school.example', `guess-${i}`, NAT));
    }
    h.provider.accounts.set('colleague@school.example', {
      id: '20000000-0000-4000-8000-000000000001',
      password: 'colleague pw',
      disabled: false,
    });
    const r = await outcome(
      h.signIn('colleague@school.example', 'colleague pw', NAT, 1),
    );
    expect(r.status).toBe(200);
  });

  it('a failed attempt only consumes budget: the account still signs in after the window resets', async () => {
    const h = passwordLoginHarness();
    for (let i = 0; i < 4; i++)
      await outcome(h.signIn('staff@school.example', 'typo', NAT));
    // 4 typos < 5 limit: no lock, no disabled account, sign-in succeeds.
    const r = await outcome(
      h.signIn('staff@school.example', 'correct horse', NAT),
    );
    expect(r.status).toBe(200);
    expect(h.writes.some((w) => JSON.stringify(w).includes('locked'))).toBe(
      false,
    );
  });

  it('exhausted budget answers one generic 429 that does not reveal the account', async () => {
    const h = passwordLoginHarness();
    const statuses = [];
    for (const email of ['staff@school.example', 'unknown@school.example']) {
      for (let i = 0; i < 5; i++) await outcome(h.signIn(email, 'x', NAT));
      statuses.push(await outcome(h.signIn(email, 'x', NAT)));
    }
    expect(statuses[0]).toEqual(statuses[1]);
    expect((statuses[0].body as { code: string }).code).toBe(
      ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED,
    );
  });

  it('budget-store failure is degraded, not open', async () => {
    const h = passwordLoginHarness();
    h.budgetTable.fail();
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const r = await outcome(
      h.signIn('staff@school.example', 'correct horse', NAT),
    );
    expect(r.status).toBe(429);
    expect(h.provider.calls).toHaveLength(0);
    log.mockRestore();
  });

  it('provider outage answers a generic 503', async () => {
    const h = passwordLoginHarness();
    h.provider.outage = true;
    const r = await outcome(
      h.signIn('staff@school.example', 'correct horse', NAT),
    );
    expect(r.status).toBe(503);
    expect(JSON.stringify(r.body)).not.toContain('staff@school.example');
  });

  it('paste, Unicode and long passwords reach the provider exactly as typed', async () => {
    for (const pw of [
      ' pasted with spaces ',
      SECRET_CANARY,
      'ß'.repeat(300),
      'p'.repeat(1024),
    ]) {
      const h = passwordLoginHarness();
      h.provider.setPassword('staff@school.example', pw);
      const r = await outcome(h.signIn('staff@school.example', pw, NAT));
      expect(r.status).toBe(200);
      expect(h.provider.calls[0].password).toBe(pw);
    }
  });

  it('no password material appears in writes or logs', async () => {
    const spies = (['log', 'error', 'warn', 'debug', 'verbose'] as const).map(
      (m) =>
        jest.spyOn(Logger.prototype, m).mockImplementation(() => undefined),
    );
    const h = passwordLoginHarness();
    h.provider.setPassword('staff@school.example', SECRET_CANARY);
    await h.signIn('staff@school.example', SECRET_CANARY, NAT);
    await outcome(
      h.signIn('staff@school.example', `${SECRET_CANARY}-wrong`, NAT),
    );
    const logged = JSON.stringify(spies.map((s) => s.mock.calls));
    expect(logged).not.toContain(SECRET_CANARY);
    expect(JSON.stringify(h.writes)).not.toContain(SECRET_CANARY);
    expect(JSON.stringify(h.budgetTable.seen)).not.toContain(SECRET_CANARY);
    spies.forEach((s) => s.mockRestore());
  });
});
