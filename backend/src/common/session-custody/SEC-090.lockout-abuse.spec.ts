import { Logger } from '@nestjs/common';
import { CHAIN_ENV, loginChain } from './login-chain.spec-helper';

const MINUTE = 60_000;
const HALF_DAY = 43_200_000;
const START = Date.UTC(2026, 11, 9, 0, 0, 0);
const ACCOUNT = 'owner@school.test';
const ATTACKER = '203.0.113.7';
const OWNER = '198.51.100.8';

describe('SEC-090 unfamiliar-address account lockout abuse', () => {
  let now = START;
  let saved: NodeJS.ProcessEnv;

  beforeEach(() => {
    saved = { ...process.env };
    Object.assign(process.env, CHAIN_ENV, { NODE_ENV: 'production' });
    now = START + MINUTE;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = saved;
    jest.restoreAllMocks();
  });

  it('one address cannot spend the shared account allowance and refuse the owner at a second address', async () => {
    const chain = loginChain();
    let guesses = 0;
    for (let window = 0; window < 6; window += 1) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        if ((await chain.attempt(ATTACKER, ACCOUNT)).admitted) guesses += 1;
      }
      now += 15 * MINUTE;
    }
    expect(await chain.attempt(OWNER, ACCOUNT, true)).toEqual({
      admitted: true,
    });
    expect(guesses).toBeLessThanOrEqual(5);
  });

  it('Retry-After reaches an actual opening, not a bucket boundary that remains locked', async () => {
    const chain = loginChain({ only: ['login-budget'] });
    for (let i = 0; i < 25; i += 1) {
      expect(
        (await chain.attempt(`198.51.100.${i + 20}`, ACCOUNT)).admitted,
      ).toBe(true);
    }
    now = START + HALF_DAY - 90_000;
    const denied = await chain.attempt(OWNER, ACCOUNT);
    expect(denied).toMatchObject({ admitted: false, status: 429 });
    expect(Number(denied.retryAfter)).toBe(HALF_DAY / 1000 + 90);
    now += Number(denied.retryAfter) * 1000;
    expect(await chain.attempt(OWNER, ACCOUNT, true)).toEqual({
      admitted: true,
    });
  });

  it('an exhausted short pair cannot hide the longer source lock in Retry-After', async () => {
    const chain = loginChain({ only: ['login-budget'] });
    for (let i = 0; i < 5; i += 1) await chain.attempt(ATTACKER, ACCOUNT);
    const denied = await chain.attempt(ATTACKER, ACCOUNT);
    expect(denied).toMatchObject({ admitted: false, status: 429 });
    expect(Number(denied.retryAfter)).toBe((2 * HALF_DAY - MINUTE) / 1000);
    now += Number(denied.retryAfter) * 1000;
    expect(await chain.attempt(ATTACKER, ACCOUNT, true)).toEqual({
      admitted: true,
    });
  });

  it('refused source retries cannot prolong the opening, and another account is unaffected', async () => {
    const chain = loginChain({ only: ['login-budget'] });
    for (let i = 0; i < 5; i += 1) await chain.attempt(ATTACKER, ACCOUNT);
    now += 15 * MINUTE;
    const denied = await chain.attempt(ATTACKER, ACCOUNT);
    expect(denied).toMatchObject({ admitted: false, status: 429 });
    const opening = now + Number(denied.retryAfter) * 1000;
    for (let i = 0; i < 10; i += 1) {
      now += 15 * MINUTE;
      const retry = await chain.attempt(ATTACKER, ACCOUNT);
      expect(retry.admitted).toBe(false);
      expect(now + Number(retry.retryAfter) * 1000).toBe(opening);
    }
    expect(await chain.attempt(ATTACKER, 'other@school.test', true)).toEqual({
      admitted: true,
    });
    now = opening;
    expect(await chain.attempt(ATTACKER, ACCOUNT, true)).toEqual({
      admitted: true,
    });
  });

  it('a full previous account bucket opens at the next roll, without adding an unnecessary half-day', async () => {
    const chain = loginChain({ only: ['login-budget'] });
    for (let i = 0; i < 25; i += 1)
      await chain.attempt(`198.51.100.${i + 20}`, ACCOUNT);
    now = START + HALF_DAY + MINUTE;
    const denied = await chain.attempt(OWNER, ACCOUNT);
    expect(denied).toMatchObject({ admitted: false, status: 429 });
    expect(Number(denied.retryAfter)).toBe(HALF_DAY / 1000 - 60);
    now += Number(denied.retryAfter) * 1000;
    expect(await chain.attempt(OWNER, ACCOUNT, true)).toEqual({
      admitted: true,
    });
  });

  it('successful sign-ins return both rolling charges even when familiarity cannot be recorded', async () => {
    delete process.env.AUTH_CEREMONY_HASH_KEY;
    const chain = loginChain({ only: ['login-budget'] });
    for (let i = 0; i < 30; i += 1) {
      expect(await chain.attempt(OWNER, ACCOUNT, true)).toEqual({
        admitted: true,
      });
    }
    for (let i = 0; i < 5; i += 1) {
      expect(await chain.attempt(OWNER, ACCOUNT)).toEqual({ admitted: true });
    }
    now += 15 * MINUTE;
    expect(await chain.attempt(OWNER, ACCOUNT)).toMatchObject({
      admitted: false,
      status: 429,
    });
  });
});
