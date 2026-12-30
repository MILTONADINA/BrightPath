// G3.5 / SECURITY_SPEC 1.2: anonymous ceremony budgets keyed on a client
// address must treat an IPv6 /64 (and an IPv4-mapped form) as one client, and
// one account's identifier budget must still bind across every address.
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { DomainException } from '../common/errors/domain.exception';
import { addressBudgetKey } from '../common/session-custody/login-budget-guard.helper';
import { PasswordLoginBudgetGuard } from './password-login-budget.guard';
import {
  PASSWORD_BUDGET_ENV,
  sharedBudgetTable,
} from './password-login.fixtures.spec-helper';

const ORIGINAL_ENV = { ...process.env };
const SOURCE_LIMIT = 3;

class LoginController {
  login(): void {
    return undefined;
  }
}

function attemptFrom(ip: string, email: string): ExecutionContextHost {
  const req = { ip, body: { email }, socket: { remoteAddress: ip } };
  return new ExecutionContextHost(
    [req],
    LoginController,
    LoginController.prototype.login,
  );
}

function guardWith(
  db: ConstructorParameters<typeof PasswordLoginBudgetGuard>[0],
): PasswordLoginBudgetGuard {
  return new PasswordLoginBudgetGuard(db);
}

/** true = the attempt may reach the provider; false = the generic 429. */
async function admitted(
  guard: PasswordLoginBudgetGuard,
  ip: string,
  email: string,
): Promise<boolean> {
  try {
    return await guard.canActivate(attemptFrom(ip, email));
  } catch (error) {
    if (error instanceof DomainException) return false;
    throw error;
  }
}

describe('G3.5 shared-NAT ceremony sources (SECURITY_SPEC 1.2)', () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      ...PASSWORD_BUDGET_ENV,
      AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: String(SOURCE_LIMIT),
    };
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('G3.5 password sign-in: hosts inside one IPv6 /64 share one source budget', async () => {
    const guard = guardWith(sharedBudgetTable().db);
    const outcomes = [
      await admitted(guard, '2001:db8:1:2::1', 'a1@school.example'),
      await admitted(guard, '2001:db8:1:2::2', 'a2@school.example'),
      await admitted(guard, '2001:db8:1:2:ffff::3', 'a3@school.example'),
      await admitted(guard, '2001:db8:1:2::4', 'a4@school.example'),
    ];
    expect(outcomes).toEqual([true, true, true, false]);
  });

  it('G3.5 password sign-in: an IPv4-mapped IPv6 address shares the IPv4 source budget', async () => {
    const guard = guardWith(sharedBudgetTable().db);
    const outcomes = [
      await admitted(guard, '198.51.100.7', 'b1@school.example'),
      await admitted(guard, '::ffff:198.51.100.7', 'b2@school.example'),
      await admitted(guard, '198.51.100.7', 'b3@school.example'),
      await admitted(guard, '::ffff:198.51.100.7', 'b4@school.example'),
    ];
    expect(outcomes).toEqual([true, true, true, false]);
  });

  it('G3.5 password sign-in: a different /64 keeps its own source budget', async () => {
    const guard = guardWith(sharedBudgetTable().db);
    for (const host of [
      '2001:db8:1:2::1',
      '2001:db8:1:2::2',
      '2001:db8:1:2::3',
    ]) {
      await admitted(guard, host, `c-${host}@school.example`);
    }
    expect(await admitted(guard, '2001:db8:1:2::9', 'c-x@school.example')).toBe(
      false,
    );
    expect(await admitted(guard, '2001:db8:1:3::1', 'c-y@school.example')).toBe(
      true,
    );
  });

  // CTO-LOGIN-BUDGET-001 (changed expectation): the strict identifier budget is
  // per (identifier, source), so one source naming a victim is bounded at five
  // and other sources are not refused by it; all sources together are bounded
  // by the looser identifier ceiling (100).
  it('G3.5 password sign-in: one identifier attacked from one address stays bounded by its strict budget, other addresses stay admitted', async () => {
    process.env.AUTH_PASSWORD_LOGIN_SOURCE_LIMIT = '20';
    const guard = guardWith(sharedBudgetTable().db);
    const outcomes: boolean[] = [];
    for (let i = 0; i < 6; i += 1) {
      outcomes.push(
        await admitted(guard, '198.51.100.10', 'victim@school.example'),
      );
    }
    expect(outcomes.slice(0, 5).every(Boolean)).toBe(true);
    expect(outcomes[5]).toBe(false);
    expect(
      await admitted(guard, '198.51.100.99', 'victim@school.example'),
    ).toBe(true);
  });

  it('G3.5 password sign-in: one identifier attacked from many addresses stays bounded by its identifier ceiling', async () => {
    process.env.AUTH_PASSWORD_LOGIN_SOURCE_LIMIT = '20';
    const guard = guardWith(sharedBudgetTable().db);
    const outcomes: boolean[] = [];
    for (let i = 0; i < 101; i += 1) {
      outcomes.push(
        await admitted(guard, `2001:db8:${i}::1`, 'victim@school.example'),
      );
    }
    expect(outcomes.slice(0, 100).every(Boolean)).toBe(true);
    expect(outcomes[100]).toBe(false);
  });

  it('G3.5 login address budget key is one key per IPv6 /64 and per IPv4-mapped form', () => {
    const req = (ip: string) => ({ ip, socket: { remoteAddress: ip } });
    expect(addressBudgetKey('login', req('2001:db8:1:2::1'))).toBe(
      addressBudgetKey('login', req('2001:db8:1:2:ffff::3')),
    );
    expect(addressBudgetKey('login', req('2001:db8:1:2::1'))).not.toBe(
      addressBudgetKey('login', req('2001:db8:1:3::1')),
    );
    expect(addressBudgetKey('login', req('::ffff:198.51.100.7'))).toBe(
      addressBudgetKey('login', req('198.51.100.7')),
    );
  });
});
