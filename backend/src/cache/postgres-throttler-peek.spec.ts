/**
 * INV-SEC-123: the read, marker and lift verbs the sign-in budgets add to the
 * Postgres throttler storage. The statements are inspected, not executed: the
 * window arithmetic, the identifiers (name-spaced, markers suffixed) and the
 * stable 503 on a fault.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PostgresThrottlerStorage } from './postgres-throttler.storage';

interface Stmt {
  strings?: readonly string[];
  values: unknown[];
}

function storageOver(fail = false, rows: unknown[] = []) {
  const seen: Stmt[] = [];
  const run = (sql: Stmt) => {
    seen.push(sql);
    return fail ? Promise.reject(new Error('db down')) : Promise.resolve(rows);
  };
  const prisma = { $queryRaw: run, $executeRaw: run };
  return {
    storage: new PostgresThrottlerStorage(prisma as unknown as PrismaService),
    seen,
  };
}

describe('PostgresThrottlerStorage peek, marker and clear', () => {
  afterEach(() => jest.useRealTimers());

  it('peek reads the current or an earlier window without charging it', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-09T05:00:00Z'));
    const { storage, seen } = storageOver(false, [{ count: 7 }]);
    const ttl = 43_200_000;
    const w = Math.floor(Date.now() / ttl);
    expect(await storage.peek('k', ttl, 'login-budget', -1)).toBe(7);
    expect(seen[0].values).toEqual(['thr:login-budget:k', w - 1]);
    const sql = (seen[0].strings ?? []).join('');
    expect(sql).toContain('SELECT count');
    expect(sql).not.toMatch(/INSERT|UPDATE/);
  });

  it('a marker is one absolute-expiry row at window 0, suffixed so it never collides with a counter', async () => {
    const { storage, seen } = storageOver(false, [{ live: 1 }]);
    await storage.setMarker('m', 2_592_000_000, 'login-familiar');
    expect(seen[0].values).toEqual([
      'thr:login-familiar:m:marker',
      2_592_000_000,
    ]);
    expect((seen[0].strings ?? []).join('')).toContain('expires_at');
    expect(await storage.hasMarker('m', 'login-familiar')).toBe(true);
    const none = storageOver(false, []);
    expect(await none.storage.hasMarker('m', 'login-familiar')).toBe(false);
  });

  it('clearWindows zeroes the current and the previous window of one counter only', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-09T05:00:00Z'));
    const { storage, seen } = storageOver();
    const ttl = 43_200_000;
    const w = Math.floor(Date.now() / ttl);
    await storage.clearWindows('k', ttl, 'login-budget');
    expect(seen[0].values).toEqual(['thr:login-budget:k', w, w - 1]);
  });

  it('every verb fails as the stable 503, never as an empty or live answer', async () => {
    const { storage } = storageOver(true);
    await expect(storage.peek('k', 1000, 'n')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(storage.setMarker('k', 1000, 'n')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(storage.hasMarker('k', 'n')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(storage.clearWindows('k', 1000, 'n')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
