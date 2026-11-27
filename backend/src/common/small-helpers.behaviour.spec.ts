import 'reflect-metadata';
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { sanitizeImportError } from './errors/sanitize-import-error';
import {
  boundedCursorLimit,
  CURSOR_LIST_MAX_LIMIT,
  emptyCursorPage,
} from './cursor-list-page.helper';
import { lockLiveStudent } from './lock-live-student.helper';
import { assertScopedUuidPaginationAnchor } from './scoped-pagination-anchor.helper';
import {
  insertOrCompensate,
  putStorageObject,
  type StorageBucket,
} from './storage-object';
import { idempotencyFingerprint } from './idempotency-fingerprint.helper';
import {
  isImpersonatedRequest,
  requestActorId,
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from './request-identity';

describe('sanitizeImportError (raw provider/DB text never reaches the importing client)', () => {
  const logger = () =>
    ({ error: jest.fn() }) as unknown as Logger & { error: jest.Mock };

  it('logs the raw error server-side with its stack', () => {
    const l = logger();
    const err = new Error('relation "students" violates secret constraint');
    sanitizeImportError(l, err, 4);
    expect(l.error).toHaveBeenCalledWith(
      'Bulk-import row 4 failed: relation "students" violates secret constraint',
      err.stack,
    );
  });
  it('logs a non-Error value as text without a stack', () => {
    const l = logger();
    sanitizeImportError(l, 'plain text', 2);
    expect(l.error).toHaveBeenCalledWith(
      'Bulk-import row 2 failed: plain text',
      undefined,
    );
  });
  it('surfaces our own domain validation message', () => {
    expect(
      sanitizeImportError(
        logger(),
        new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Class 9Z does not exist',
        ),
        1,
      ),
    ).toBe('Class 9Z does not exist');
  });
  it('maps client-fault Prisma errors to a friendly, non-leaking line', () => {
    const unique = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`email`)',
      {
        code: 'P2002',
        clientVersion: 'x',
      },
    );
    const msg = sanitizeImportError(logger(), unique, 3);
    expect(msg).toBe('A record with these details already exists.');
    expect(msg).not.toContain('email');
    expect(
      sanitizeImportError(
        logger(),
        new Prisma.PrismaClientValidationError('Invalid `prisma.x`', {
          clientVersion: 'x',
        }),
        3,
      ),
    ).toBe('The request contains invalid data.');
  });
  it('anything else is a generic row message with no raw detail', () => {
    const msg = sanitizeImportError(
      logger(),
      new Error('password=hunter2 at 10.0.0.5'),
      7,
    );
    expect(msg).toBe('Row 7 could not be imported');
    expect(msg).not.toContain('hunter2');
    expect(sanitizeImportError(logger(), 'string error', 8)).toBe(
      'Row 8 could not be imported',
    );
    expect(sanitizeImportError(logger(), undefined, 9)).toBe(
      'Row 9 could not be imported',
    );
  });
});

describe('cursor list page helpers (INV-TRUTH-022)', () => {
  it('clamps the page size into 1..100 and treats absent or invalid as the maximum', () => {
    expect(CURSOR_LIST_MAX_LIMIT).toBe(100);
    expect(boundedCursorLimit()).toBe(100);
    expect(boundedCursorLimit(0)).toBe(100);
    expect(boundedCursorLimit(NaN)).toBe(100);
    expect(boundedCursorLimit('abc' as never)).toBe(100);
    expect(boundedCursorLimit(-5)).toBe(1);
    expect(boundedCursorLimit(1)).toBe(1);
    expect(boundedCursorLimit(37)).toBe(37);
    expect(boundedCursorLimit(100)).toBe(100);
    expect(boundedCursorLimit(5000)).toBe(100);
    expect(boundedCursorLimit('20' as never)).toBe(20);
  });
  it('gives a tenantless caller an authoritative empty page', () => {
    expect(emptyCursorPage(25)).toEqual({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
  });
});

describe('lockLiveStudent', () => {
  it('locks only a live student of the caller tenant (the predicate is in the locking statement)', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ id: 's1' }]);
    await expect(
      lockLiveStudent(
        { $queryRaw: queryRaw } as never,
        'student-1',
        'tenant-1',
      ),
    ).resolves.toBeUndefined();
    const [sql] = queryRaw.mock.calls[0];
    expect(sql.sql ?? sql.strings.join('?')).toMatch(
      /tenant_id = .*AND deleted_at IS NULL\s+FOR UPDATE/s,
    );
    expect(sql.values).toEqual(['student-1', 'tenant-1']);
  });
  it('answers not-found for a missing, soft-deleted or foreign-tenant student', async () => {
    await expect(
      lockLiveStudent(
        { $queryRaw: jest.fn().mockResolvedValue([]) } as never,
        'a',
        'b',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('assertScopedUuidPaginationAnchor', () => {
  const UUID = '3f2c9b6e-8a1d-4d5e-9b7a-1c2d3e4f5a6b';
  it('does nothing without a cursor and never queries', async () => {
    const find = jest.fn();
    await expect(
      assertScopedUuidPaginationAnchor(null, find),
    ).resolves.toBeUndefined();
    expect(find).not.toHaveBeenCalled();
  });
  it('accepts an anchor that exists in the caller scope', async () => {
    const find = jest.fn().mockResolvedValue({ id: UUID });
    await expect(
      assertScopedUuidPaginationAnchor({ id: UUID }, find),
    ).resolves.toBeUndefined();
    expect(find).toHaveBeenCalledWith(UUID);
  });
  it('malformed, missing and out-of-scope anchors fail identically; malformed never reaches the lookup', async () => {
    const find = jest.fn().mockResolvedValue(null);
    const fail = (cursor: { id: string }, msg?: string) =>
      assertScopedUuidPaginationAnchor(cursor, find, msg).catch(
        (e: unknown) => e,
      );
    const malformed = await fail({ id: "1'; DROP TABLE" });
    expect(find).not.toHaveBeenCalled();
    const outOfScope = await fail({ id: UUID });
    expect(find).toHaveBeenCalledTimes(1);
    for (const e of [malformed, outOfScope]) {
      expect(e).toBeInstanceOf(BadRequestException);
      expect((e as BadRequestException).message).toBe(
        'Invalid pagination cursor',
      );
    }
    expect(
      ((await fail({ id: 'nope' }, 'Bad cursor')) as BadRequestException)
        .message,
    ).toBe('Bad cursor');
  });
});

describe('storage object upload helpers', () => {
  const bucket = (
    over: Partial<StorageBucket> = {},
  ): StorageBucket & Record<string, jest.Mock> =>
    ({
      upload: jest.fn().mockResolvedValue({ error: null }),
      getPublicUrl: jest
        .fn()
        .mockReturnValue({ data: { publicUrl: 'https://cdn.example/p' } }),
      createSignedUrl: jest.fn(),
      remove: jest.fn().mockResolvedValue({ error: null }),
      ...over,
    }) as never;
  const logger = () =>
    ({ warn: jest.fn() }) as unknown as Logger & { warn: jest.Mock };

  it('uploads with a sanitised content type, never overwriting, and returns the public URL', async () => {
    const b = bucket();
    const url = await putStorageObject(
      b,
      'a/b.html',
      { buffer: Buffer.from('x'), mimetype: 'text/html' },
      logger(),
    );
    expect(url).toBe('https://cdn.example/p');
    const [path, , opts] = b.upload.mock.calls[0];
    expect(path).toBe('a/b.html');
    expect(opts.upsert).toBe(false);
    expect(opts.contentType).not.toMatch(/html|javascript/i);
  });
  it('a failed upload is a generic 500 and logs the path and storage message', async () => {
    const l = logger();
    const b = bucket({
      upload: jest
        .fn()
        .mockResolvedValue({ error: { message: 'bucket full' } }) as never,
    });
    await expect(
      putStorageObject(
        b,
        'p',
        { buffer: Buffer.alloc(0), mimetype: 'image/png' },
        l,
      ),
    ).rejects.toThrow(InternalServerErrorException);
    expect(l.warn).toHaveBeenCalledWith(
      'Storage upload failed for "p": bucket full',
    );
    expect(b.getPublicUrl).not.toHaveBeenCalled();
  });

  describe('insertOrCompensate', () => {
    it('returns the insert result and leaves the object alone on success', async () => {
      const b = bucket();
      await expect(
        insertOrCompensate(b, 'p', async () => 42, logger()),
      ).resolves.toBe(42);
      expect(b.remove).not.toHaveBeenCalled();
    });
    it('removes the just-uploaded object when the insert throws, then rethrows the ORIGINAL error', async () => {
      const b = bucket();
      const l = logger();
      const boom = new Error('insert failed');
      await expect(
        insertOrCompensate(b, 'p', () => Promise.reject(boom), l),
      ).rejects.toBe(boom);
      expect(b.remove).toHaveBeenCalledWith(['p']);
      expect(l.warn).not.toHaveBeenCalled();
    });
    it.each([
      ['storage error message', { error: { message: 'denied' } }, 'denied'],
      [
        'storage error without message',
        { error: { code: 'x' } },
        '{"code":"x"}',
      ],
      [
        'no observable result',
        undefined,
        'storage returned no observable result',
      ],
      ['result without error key', {}, 'storage returned no observable result'],
    ])(
      'logs a failed cleanup (%s) without masking the original error',
      async (_n, outcome, detail) => {
        const b = bucket({
          remove: jest.fn().mockResolvedValue(outcome) as never,
        });
        const l = logger();
        const boom = new Error('insert failed');
        await expect(
          insertOrCompensate(b, 'p', () => Promise.reject(boom), l),
        ).rejects.toBe(boom);
        expect(l.warn).toHaveBeenCalledWith(
          `Orphan-blob cleanup failed for "p": ${detail}`,
        );
      },
    );
    it('logs a throwing cleanup and still rethrows the original error', async () => {
      const b = bucket({
        remove: jest.fn().mockRejectedValue(new Error('network')) as never,
      });
      const l = logger();
      const boom = new Error('insert failed');
      await expect(
        insertOrCompensate(b, 'p', () => Promise.reject(boom), l),
      ).rejects.toBe(boom);
      expect(l.warn).toHaveBeenCalledWith(
        'Orphan-blob cleanup failed for "p": Error: network',
      );
    });
  });
});

describe('idempotencyFingerprint', () => {
  const fp = (v: unknown, ns = 'ns') => idempotencyFingerprint(ns, v);
  it('ignores object key order but not array order or scalar types', () => {
    expect(fp({ a: 1, b: { c: 2, d: 3 } })).toBe(
      fp({ b: { d: 3, c: 2 }, a: 1 }),
    );
    expect(fp([1, 2])).not.toBe(fp([2, 1]));
    expect(fp({ a: 1 })).not.toBe(fp({ a: '1' }));
    expect(fp(true)).not.toBe(fp('true'));
    expect(fp(null)).not.toBe(fp(undefined));
    expect(fp({ a: undefined })).not.toBe(fp({}));
  });
  it('separates identity domains by namespace', () => {
    expect(fp({ a: 1 }, 'one')).not.toBe(fp({ a: 1 }, 'two'));
    expect(fp({ a: 1 }, 'one')).toMatch(/^[0-9a-f]{64}$/);
  });
  it('distinguishes special numbers, negative zero, bigint and type-lookalikes', () => {
    const values = [NaN, Infinity, -Infinity, -0, 0, 5n, 5, '5'];
    expect(new Set(values.map((v) => fp(v))).size).toBe(values.length);
  });
  it('encodes dates, buffers and unsupported values without collisions', () => {
    expect(fp(new Date('2026-06-01T00:00:00Z'))).toBe(
      fp(new Date('2026-06-01T00:00:00.000Z')),
    );
    expect(fp(new Date('2026-06-01T00:00:00Z'))).not.toBe(
      fp('2026-06-01T00:00:00.000Z'),
    );
    expect(fp(Buffer.from('abc'))).not.toBe(fp(Buffer.from('abd')));
    expect(fp(Symbol('x'))).toBe(fp(Symbol('y')));
    expect(fp(() => 1)).not.toBe(fp(Symbol('x')));
  });
  it('refuses a circular input rather than recursing, but allows a shared (non-circular) reference', () => {
    const a: Record<string, unknown> = {};
    a.self = a;
    expect(() => fp(a)).toThrow(TypeError);
    const shared = { x: 1 };
    expect(() => fp({ l: shared, r: shared })).not.toThrow();
  });
});

describe('request identity helpers', () => {
  it('actor and tenant are required, never coerced to an empty string', () => {
    expect(requestActorId({ user: { sub: 'u1' } })).toBe('u1');
    expect(() => requestActorId({})).toThrow(UnauthorizedException);
    expect(() => requestActorId({ user: { sub: '' } })).toThrow(
      UnauthorizedException,
    );
    expect(requestTenantId({ user: { tenant_id: 't1' } })).toBe('t1');
    expect(() => requestTenantId({ user: { tenant_id: null } })).toThrow(
      ForbiddenException,
    );
  });
  it('detects impersonation from either marker', () => {
    expect(isImpersonatedRequest({ user: { sub: 'u1' } })).toBe(false);
    expect(isImpersonatedRequest({})).toBe(false);
    expect(
      isImpersonatedRequest({ user: { sub: 'u1', actorSub: 'admin' } }),
    ).toBe(true);
    expect(
      isImpersonatedRequest({
        user: { sub: 'u1', impersonationSessionId: 's' },
      }),
    ).toBe(true);
  });
  it('grant principal is refused while impersonating, so the target grants never lend to the impersonator', () => {
    expect(requestGrantPrincipalId({ user: { sub: 'u1' } })).toBe('u1');
    expect(() =>
      requestGrantPrincipalId({ user: { sub: 'target', actorSub: 'admin' } }),
    ).toThrow(ForbiddenException);
    expect(() =>
      requestGrantPrincipalId({
        user: { sub: 'target', impersonationSessionId: 's' },
      }),
    ).toThrow(ForbiddenException);
    expect(() => requestGrantPrincipalId({})).toThrow(UnauthorizedException);
  });
  it('role scope defaults to no authority', () => {
    expect(requestRoleScope({})).toEqual({
      tenantWide: false,
      organizationIds: [],
    });
    const scope = { tenantWide: false, organizationIds: ['s1'] };
    expect(requestRoleScope({ organizationScope: scope })).toBe(scope);
  });
});
