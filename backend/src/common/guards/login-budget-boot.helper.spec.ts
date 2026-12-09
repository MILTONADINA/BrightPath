/**
 * INV-SEC-123: a per-address sign-in rate at or above the global rate is a
 * misconfiguration that would refuse every sign-in; production boot refuses
 * it, naming the variables (never their values), and development only warns.
 */
import { Logger } from '@nestjs/common';
import { validateAppEnv } from '../../app-env-validation';
import {
  assertLoginBudgetOrdering,
  loginBudgetOrderingViolations,
} from './login-budget-boot.helper';

const BOOT_BASE: Record<string, string> = {
  DATABASE_URL: 'placeholder',
  SUPABASE_URL: 'https://placeholder.invalid',
  EVENT_FEED_CURSOR_SECRET: 'placeholder',
  SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
  ENCRYPTION_KEY: 'placeholder',
  FRONTEND_URL: 'https://placeholder.invalid',
};
const GOOD = {
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
};

describe('INV-SEC-123 boot: address rate below global rate', () => {
  it('a correctly ordered configuration, and unset or malformed values, are not boot failures', () => {
    expect(loginBudgetOrderingViolations(GOOD)).toEqual([]);
    expect(loginBudgetOrderingViolations({})).toEqual([]);
    expect(
      loginBudgetOrderingViolations({
        AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: 'abc',
        AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '5',
      }),
    ).toEqual([]);
    expect(() =>
      assertLoginBudgetOrdering({ NODE_ENV: 'production', ...GOOD }),
    ).not.toThrow();
  });

  it('production refuses an address limit at or above the global limit, naming both variables and no value', () => {
    for (const address of ['300', '301', '9000']) {
      const env = {
        NODE_ENV: 'production',
        ...GOOD,
        AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: address,
      };
      let message = '';
      try {
        assertLoginBudgetOrdering(env);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain('AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE');
      expect(message).toContain('AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE');
      expect(message).toContain('refusing to boot');
      expect(message).not.toMatch(/\b(300|301|9000)\b/);
    }
  });

  it('production refuses a durable source rate at or above the global rate, compared as rates', () => {
    // 120 per 120 s is 1/s, the same as 300 per 300 s.
    for (const [limit, window, gl, gw] of [
      ['300', '60', '300', '60'],
      ['120', '120', '300', '300'],
      ['600', '60', '300', '60'],
    ]) {
      const env = {
        NODE_ENV: 'production',
        ...GOOD,
        AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: limit,
        AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: window,
        AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: gl,
        AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: gw,
      };
      expect(() => assertLoginBudgetOrdering(env)).toThrow(
        /AUTH_PASSWORD_LOGIN_SOURCE_LIMIT.*AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT/s,
      );
    }
  });

  it('an unset NODE_ENV is production-like and refuses; development and test only warn', () => {
    const bad = { ...GOOD, AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '300' };
    expect(() => assertLoginBudgetOrdering(bad)).toThrow(/refusing to boot/);
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    for (const NODE_ENV of ['development', 'test']) {
      expect(() =>
        assertLoginBudgetOrdering({ ...bad, NODE_ENV }),
      ).not.toThrow();
    }
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[0][0])).toContain(
      'AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE',
    );
    warn.mockRestore();
  });

  it('the real boot validator carries the check', () => {
    expect(() =>
      validateAppEnv({ ...BOOT_BASE, NODE_ENV: 'production', ...GOOD }),
    ).not.toThrow(/INV-SEC-123/);
    expect(() =>
      validateAppEnv({
        ...BOOT_BASE,
        NODE_ENV: 'production',
        ...GOOD,
        AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '300',
      }),
    ).toThrow(/INV-SEC-123.*AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE/s);
  });
});
