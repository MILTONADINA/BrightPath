/**
 * INV-SEC-100 (AUTH-001 / F1): attack the real SecurityMfaBackupCodesService.
 *
 * The attacker has a copy of the code table (stored digests) or guesses online.
 * The secure outcome: a digest alone yields nothing (80-bit CSPRNG codes under
 * a server-held HMAC key), legacy 32-bit codes never verify, a code works
 * once, wrong guesses are budgeted per user, and with no key the service
 * refuses instead of falling back to an unkeyed hash.
 */
import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash, createHmac } from 'crypto';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { backupCodeDigest } from './mfa-backup-code-digest.helper';
import { SecurityMfaService } from './security-mfa.service';
import { MFA_VERIFY_BUDGET } from './mfa-verify-budget.helper';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';

jest.mock('otplib', () => ({ verify: jest.fn() }));
import * as otplib from 'otplib';

const KEY_ENV = 'MFA_BACKUP_CODE_HMAC_KEY';
const KEY = 'k'.repeat(48);
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const TENANT = '33333333-3333-4333-8333-333333333333';
const FORMAT = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;

interface Row {
  id: string;
  user_id: string;
  code_hash: string;
  used_at: Date | null;
}

/** In-memory stand-in for the raw statements the service issues. */
function fakePrisma(rows: Row[]) {
  let seq = 0;
  const db = {
    rows,
    $executeRaw: (q: Prisma.Sql) => {
      if (/pg_advisory/.test(q.sql)) return Promise.resolve(0);
      if (/INSERT INTO public\.mfa_backup_codes/.test(q.sql)) {
        for (let i = 0; i < q.values.length; i += 3)
          rows.push({
            id: `row-${++seq}`,
            user_id: String(q.values[i]),
            code_hash: String(q.values[i + 2]),
            used_at: null,
          });
        return Promise.resolve(1);
      }
      for (const r of rows)
        if (r.used_at === null && q.values.includes(r.user_id))
          r.used_at = new Date();
      return Promise.resolve(1);
    },
    $queryRaw: (q: Prisma.Sql) => {
      const user = rows.filter((r) => q.values.includes(r.user_id));
      if (/UPDATE public\.mfa_backup_codes/.test(q.sql)) {
        const hit = user.find(
          (r) =>
            r.used_at === null &&
            (q.values.includes(r.code_hash) || q.values.includes(r.id)),
        );
        if (hit) hit.used_at = new Date();
        return Promise.resolve(hit ? [{ id: hit.id }] : []);
      }
      if (/NOT LIKE/.test(q.sql))
        return Promise.resolve([
          {
            count: user.filter((r) => !r.code_hash.startsWith('hmac1:')).length,
          },
        ]);
      if (/COUNT/.test(q.sql))
        return Promise.resolve([
          { count: user.filter((r) => r.used_at === null).length },
        ]);
      return Promise.resolve(user.filter((r) => r.used_at === null));
    },
    $transaction: <T>(cb: (tx: typeof db) => Promise<T>) => cb(db),
  };
  return db;
}

function fakeBudget() {
  const counts = new Map<string, number>();
  return {
    check: (id: string, max: number) => {
      const current = (counts.get(id) ?? 0) + 1;
      counts.set(id, current);
      return Promise.resolve({
        allowed: current <= max,
        current,
        remaining: Math.max(0, max - current),
      });
    },
  };
}

async function build(rows: Row[] = []) {
  const prisma = fakePrisma(rows);
  const mfa = {
    getMFAStatus: jest.fn().mockResolvedValue({ enabled: true }),
    getMFAChallengeFactor: jest.fn().mockResolvedValue({
      id: 'f1',
      version: 1,
      secret: 'S',
      secretEncrypted: 'c',
      verifiedAt: null,
    }),
    markVerified: jest.fn().mockResolvedValue({
      factorId: 'f1',
      factorVersion: 1,
      verifiedAt: new Date(),
    }),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      SecurityMfaBackupCodesService,
      { provide: PrismaService, useValue: prisma },
      { provide: SecurityMfaService, useValue: mfa },
      { provide: RateLimitService, useValue: fakeBudget() },
      // SEC-018 verification budget: always admits here; proven in sec-018-totp-attempt-budget.spec.ts.
      {
        provide: MFA_VERIFY_BUDGET,
        useValue: {
          reserve: async () => 'reservation',
          release: async () => undefined,
          fail: async () => undefined,
        },
      },
    ],
  }).compile();
  return { service: moduleRef.get(SecurityMfaBackupCodesService), rows };
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const plain = (c: string) => c.replace(/-/g, '');

describe('INV-SEC-100 MFA backup codes resist a table copy and online guessing', () => {
  const saved = process.env[KEY_ENV];
  beforeEach(() => {
    process.env[KEY_ENV] = KEY;
  });
  afterAll(() => {
    if (saved === undefined) delete process.env[KEY_ENV];
    else process.env[KEY_ENV] = saved;
  });

  it('issues 10 distinct codes of 80 bits, grouped for typing', async () => {
    const { service } = await build();
    const codes = await service.regenerate(USER, TENANT);
    expect(codes).toHaveLength(10);
    for (const c of codes) expect(c).toMatch(FORMAT);
    expect(new Set(codes).size).toBe(10);
    // 16 symbols of a 32-symbol alphabet = 80 bits.
    expect(plain(codes[0])).toHaveLength(16);
  });

  it('stores a keyed digest, never a bare SHA-256 of the code', async () => {
    const { service, rows } = await build();
    const codes = await service.regenerate(USER, TENANT);
    const stored = new Set(rows.map((r) => r.code_hash));
    // Unconditional: one distinct stored digest per issued code, so the loops
    // below cannot pass over an empty batch.
    expect(codes).toHaveLength(10);
    expect(stored.size).toBe(codes.length);
    for (const c of codes) {
      for (const guess of [c, plain(c), plain(c).toLowerCase(), USER + c])
        expect(stored.has(sha(guess))).toBe(false);
    }
    // A table copy plus the algorithm is useless without the key: the digests
    // differ per user key, so they cannot be reproduced from the code alone.
    for (const r of rows) expect(r.code_hash).toMatch(/^hmac1:[0-9a-f]{64}$/);
  });

  it('the digest depends on the server key and equals an independently computed HMAC', () => {
    const code = 'ABCD-EFGH-JKMN-PQRS';
    const keyA = 'a'.repeat(48);
    process.env[KEY_ENV] = keyA;
    const withA = backupCodeDigest(USER, code);
    process.env[KEY_ENV] = 'b'.repeat(48);
    const withB = backupCodeDigest(USER, code);
    process.env[KEY_ENV] = KEY;
    // A bare hash would give the same value under both keys.
    expect(withA).not.toBe(withB);
    const expected = createHmac('sha256', Buffer.from(keyA, 'utf8'))
      .update(`mfa-backup-code:v1\0${USER}\0ABCDEFGHJKMNPQRS`)
      .digest('hex');
    expect(withA).toBe(`hmac1:${expected}`);
  });

  it('a legacy 8-hex code never verifies, even if its row is still unused', async () => {
    const legacy = 'deadbeef';
    const { service } = await build([
      { id: 'old', user_id: USER, code_hash: sha(legacy), used_at: null },
    ]);
    await expect(service.consume(USER, legacy)).resolves.toBe(false);
  });

  it('tells a user whose only codes were legacy to generate new ones', async () => {
    (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });
    const { service } = await build([
      {
        id: 'old',
        user_id: USER,
        code_hash: sha('deadbeef'),
        used_at: new Date(),
      },
    ]);
    const r = await service.verifyMfa(USER, 'deadbeef');
    expect(r.valid).toBe(false);
    expect(r.message).toMatch(/generate new backup codes/i);
  });

  it('is single use and accepts the grouped, lowercase, spaced forms', async () => {
    const { service } = await build();
    const [first] = await service.regenerate(USER, TENANT);
    await expect(
      service.consume(USER, ` ${first.toLowerCase().replace(/-/g, ' ')} `),
    ).resolves.toBe(true);
    await expect(service.consume(USER, first)).resolves.toBe(false);
  });

  it('binds a code to its user', async () => {
    const { service } = await build();
    const [code] = await service.regenerate(USER, TENANT);
    await expect(service.consume(OTHER, code)).resolves.toBe(false);
    await expect(service.consume(USER, code)).resolves.toBe(true);
  });

  it('SEC-041 current backup-code consumers also admit only one concurrent claim', async () => {
    const { service } = await build();
    const [code] = await service.regenerate(USER, TENANT);
    const results = await Promise.all([
      service.consume(USER, code),
      service.consume(USER, code),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.filter((result) => !result)).toHaveLength(1);
  });

  it('refuses every attempt after 5 wrong ones, even the right code', async () => {
    const { service } = await build();
    const [code] = await service.regenerate(USER, TENANT);
    for (let i = 0; i < 5; i += 1)
      await expect(service.consume(USER, 'AAAA-AAAA-AAAA-AAAA')).resolves.toBe(
        false,
      );
    const refused = service.consume(USER, code);
    await expect(refused).rejects.toBeInstanceOf(HttpException);
    await expect(refused).rejects.toHaveProperty('status', 429);
  });

  it('keeps the budget per user', async () => {
    const { service } = await build();
    for (let i = 0; i < 5; i += 1) await service.consume(OTHER, 'x');
    await expect(service.consume(OTHER, 'x')).rejects.toBeInstanceOf(
      HttpException,
    );
    await expect(service.consume(USER, 'x')).resolves.toBe(false);
  });

  it.each([
    ['unset', undefined],
    ['empty', ''],
    ['too short', 'short'],
  ])('fails closed when the key is %s', async (_label, value) => {
    const { service, rows } = await build();
    if (value === undefined) delete process.env[KEY_ENV];
    else process.env[KEY_ENV] = value;
    await expect(service.regenerate(USER, TENANT)).rejects.toBeInstanceOf(
      HttpException,
    );
    await expect(
      service.consume(USER, 'AAAA-AAAA-AAAA-AAAA'),
    ).rejects.toBeInstanceOf(HttpException);
    expect(rows).toHaveLength(0);
  });
});
