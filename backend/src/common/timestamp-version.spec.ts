import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import type { Prisma } from '@prisma/client';
import { advanceAttendanceRecordVersions } from '../attendance/attendance-record-version.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { SecurityLockoutService } from '../security/security-lockout.service';
import {
  atNullableTimestampVersion,
  atTimestampVersion,
} from './timestamp-version';

/**
 * INV-CONC-040. The fake stores timestamps in MICROSECONDS, as Postgres
 * timestamptz(6) does, hands the application a millisecond JS Date, as the
 * driver does, and stamps a sub-millisecond value on every UPDATE, as the
 * set_updated_at trigger does. Real Prisma 7 + adapter-pg on PostgreSQL 16
 * behaved identically (equality CAS count 0 on every edit; window count 1;
 * stale replay 0).
 */
const BASE_MS = Date.parse('2026-08-24T08:00:00.000Z');
let clockUs = BigInt(BASE_MS) * 1000n + 123_456n;
const nowUs = () => (clockUs += 1_000_317n); // each write lands at a new sub-ms instant
const toDate = (us: bigint) => new Date(Number(us / 1000n));
const usOf = (d: Date) => BigInt(d.getTime()) * 1000n;

function matchesTimestamp(storedUs: bigint, cond: unknown): boolean {
  if (cond instanceof Date) return usOf(cond) === storedUs; // driver sends ms
  const range = cond as { gte: Date; lt: Date };
  return storedUs >= usOf(range.gte) && storedUs < usOf(range.lt);
}

type Row = Record<string, unknown> & { id: string; updated_at_us: bigint };

function microsecondTable(rows: Row[]) {
  const visible = (row: Row) => ({
    ...row,
    updated_at: toDate(row.updated_at_us),
  });
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, cond]) => {
      if (key === 'updated_at')
        return matchesTimestamp(row.updated_at_us, cond);
      if (cond && typeof cond === 'object' && 'in' in cond) {
        return (cond as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === cond;
    });
  return {
    findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      rows.filter((r) => matches(r, where)).map(visible),
    ),
    findUnique: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) => {
        const row = rows.find((r) => matches(r, where));
        return row ? visible(row) : null;
      },
    ),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const hit = rows.filter((r) => matches(r, where));
        for (const row of hit) {
          Object.assign(row, data);
          row.updated_at_us = nowUs(); // BEFORE UPDATE trigger overrides the caller's value
        }
        return { count: hit.length };
      },
    ),
  };
}

describe('atTimestampVersion (INV-CONC-040)', () => {
  it('matches exactly the stored microsecond instant the reader observed', () => {
    const storedUs = BigInt(BASE_MS) * 1000n + 435_312n;
    const observed = toDate(storedUs);
    expect(matchesTimestamp(storedUs, observed)).toBe(false); // the old equality predicate
    expect(matchesTimestamp(storedUs, atTimestampVersion(observed))).toBe(true);
    expect(
      matchesTimestamp(storedUs + 1000n, atTimestampVersion(observed)),
    ).toBe(false);
  });

  it('accepts an ISO token from a client and refuses an invalid one', () => {
    expect(atTimestampVersion('2026-08-24T08:00:00.435Z')).toEqual({
      gte: new Date('2026-08-24T08:00:00.435Z'),
      lt: new Date('2026-08-24T08:00:00.436Z'),
    });
    expect(() => atTimestampVersion('not-a-date')).toThrow(TypeError);
  });

  it('maps a null token on a nullable column to IS NULL', () => {
    expect(atNullableTimestampVersion(null)).toBeNull();
    expect(atNullableTimestampVersion(undefined)).toBeNull();
  });
});

describe('call sites compare-and-set at observed precision', () => {
  it('attendance: a trigger-stamped register advances, and a stale read still conflicts', async () => {
    // FR-016: the register carries its school leaf; the CAS predicates it.
    const rows: Row[] = [
      {
        id: 'r1',
        tenant_id: 't1',
        organization_id: 'o1',
        updated_at_us: nowUs(),
      },
    ];
    const tx = { attendance_records: microsecondTable(rows) };
    await expect(
      advanceAttendanceRecordVersions(
        tx as unknown as Prisma.TransactionClient,
        ['r1'],
        't1',
        ['o1'],
      ),
    ).resolves.toBeUndefined();
    await expect(
      advanceAttendanceRecordVersions(
        tx as unknown as Prisma.TransactionClient,
        ['r1'],
        't1',
        ['o1'],
      ),
    ).resolves.toBeUndefined(); // the second edit of the same register

    // A concurrent writer between our read and our write must still win.
    const table = tx.attendance_records;
    const realFind = table.findMany.getMockImplementation()!;
    table.findMany.mockImplementationOnce(async (args) => {
      const seen = await realFind(args);
      rows[0].updated_at_us = nowUs();
      return seen;
    });
    await expect(
      advanceAttendanceRecordVersions(
        tx as unknown as Prisma.TransactionClient,
        ['r1'],
        't1',
        ['o1'],
      ),
    ).rejects.toThrow('changed concurrently');
  });

  it('lockout: an expired lock auto-unlocks instead of staying locked forever', async () => {
    const lockedLongAgo = BigInt(BASE_MS - 24 * 3600_000) * 1000n + 777_111n;
    const profiles = microsecondTable([
      {
        id: 'u1',
        tenant_id: null,
        status: 'locked',
        updated_at_us: lockedLongAgo,
      },
    ]);
    const service = new SecurityLockoutService({
      profiles,
      tenant_security_settings: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService);
    jest.useFakeTimers({ now: BASE_MS });
    try {
      await expect(
        service.checkAndLockAccount('u1', '203.0.113.9'),
      ).resolves.toEqual({
        locked: false,
      });
    } finally {
      jest.useRealTimers();
    }
  });
});

/**
 * Sweep gate: a trigger/now()-stamped `updated_at` read back from the database
 * must never be compared by equality inside a write predicate again.
 */
// INV-VERIFY-024-CLASS: Enumerates every non-spec backend source file for the no-millisecond-equality write rule.
describe('no millisecond equality on a read-back updated_at in a write predicate', () => {
  const root = join(__dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.ts') && !name.endsWith('.spec.ts'))
        files.push(path);
    }
  };
  walk(root);

  it('finds none', () => {
    const offenders: string[] = [];
    const equality =
      /^\s+updated_at: [A-Za-z_][\w.]*\.(updated_at|updatedAt),?\s*$/;
    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (!equality.test(line)) return;
        const before = lines.slice(Math.max(0, i - 12), i).join('\n');
        const after = lines.slice(i, i + 25).join('\n');
        // An inline `where: {` or a named predicate object (`const appliedWhere = {`).
        const inWhere =
          /(where\s*[:=]\s*\{|\w*[wW]here\w*\s*=\s*\{)[^}]*$/s.test(before);
        const isWrite =
          /(updateMany|updateManyAndReturn|\.update|deleteMany|\.delete)\(/.test(
            before + after,
          );
        if (inWhere && isWrite)
          offenders.push(`${relative(root, file)}:${i + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
