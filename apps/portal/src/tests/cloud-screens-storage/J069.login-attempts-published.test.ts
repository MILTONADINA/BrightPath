/**
 * J069, feature 05 (Out of Scope, PROVISIONAL): a login attempt is a server
 * fact. Every login-attempt call the sessions API exports is published, and it
 * exports no writer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isPublished, type PortalCall } from './published-call';

const calls: PortalCall[] = [];

vi.mock('@/lib/api/backendApi', () => {
  const record = (method: PortalCall['method']) => async (path: string) => {
    calls.push({ method, path });
    return { data: {} };
  };
  return {
    backendApi: { get: record('get'), post: record('post'), delete: record('delete') },
  };
});

import * as sessions from '@/lib/api/sessions';

const ARGUMENTS: Record<string, unknown[]> = {
  fetchLoginAttempts: ['user-1'],
  getFailedLoginCount: ['person@school.test'],
  clearLoginAttempts: ['user-1'],
};

const loginAttemptExports = Object.entries(sessions).filter(
  ([name, value]) => typeof value === 'function' && /LoginAttempt|FailedLogin/.test(name),
);

describe('J069 login attempts: the sessions API calls only published operations', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('J069 AC1: every exported login-attempt function calls a published method and path', async () => {
    for (const [name, fn] of loginAttemptExports) {
      const request = fn as (...args: unknown[]) => Promise<unknown>;
      await request(...(ARGUMENTS[name] ?? [{}]));
    }
    expect(calls.filter((call) => !isPublished(call))).toEqual([]);
  });

  it('J069 AC2: the sessions API exports the two reads and the clear, and no writer', () => {
    expect(loginAttemptExports.map(([name]) => name).sort()).toEqual(
      Object.keys(ARGUMENTS).sort(),
    );
  });
});
