import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import {
  appendVersion,
  boundedLimit,
  canonicalJson,
  idCursor,
  keysetPage,
  requireIdempotencyKey,
  rulesContextOf,
  rulesIntentDigest,
  versionCursor,
  type InstitutionRulesContext,
  type InstitutionRulesRequest,
} from './institution-rules-scope.helper';

const ORG = '8bf0ba5b-dc3d-4a7b-8f4a-0a1b2c3d4e5f';
const ctx: InstitutionRulesContext = {
  tenantId: 't1',
  userId: 'u1',
  organizationId: ORG,
};
const req = (
  over: Partial<InstitutionRulesRequest> = {},
): InstitutionRulesRequest => ({
  user: { sub: 'u1', tenant_id: 't1' },
  institutionRulesScope: { tenantId: 't1', organizationIds: [ORG] },
  ...over,
});

describe('rulesContextOf', () => {
  it('returns tenant, actor and the granted leaf', () => {
    expect(rulesContextOf(req(), ORG)).toEqual(ctx);
  });
  it('404s without scope, with a foreign tenant, or an ungranted leaf', () => {
    expect(() =>
      rulesContextOf(req({ institutionRulesScope: undefined }), ORG),
    ).toThrow(NotFoundException);
    expect(() =>
      rulesContextOf(
        req({
          institutionRulesScope: { tenantId: 't2', organizationIds: [ORG] },
        }),
        ORG,
      ),
    ).toThrow(NotFoundException);
    expect(() => rulesContextOf(req(), 'other-org')).toThrow(NotFoundException);
  });
  it('requires a tenant and an actor from the session', () => {
    expect(() => rulesContextOf(req({ user: { sub: 'u1' } }), ORG)).toThrow(
      ForbiddenException,
    );
    expect(() =>
      rulesContextOf(req({ user: { tenant_id: 't1' } }), ORG),
    ).toThrow(UnauthorizedException);
  });
});

describe('requireIdempotencyKey', () => {
  it('reads either header, first value of an array', () => {
    expect(
      requireIdempotencyKey({ headers: { 'idempotency-key': 'k1' } }),
    ).toBe('k1');
    expect(
      requireIdempotencyKey({ headers: { 'x-idempotency-key': 'k2' } }),
    ).toBe('k2');
    expect(
      requireIdempotencyKey({ headers: { 'idempotency-key': ['a', 'b'] } }),
    ).toBe('a');
  });
  it('rejects missing, blank and non-string keys', () => {
    expect(() => requireIdempotencyKey({})).toThrow(BadRequestException);
    expect(() =>
      requireIdempotencyKey({ headers: { 'idempotency-key': '  ' } }),
    ).toThrow(BadRequestException);
    expect(() =>
      requireIdempotencyKey({ headers: { 'idempotency-key': [] } }),
    ).toThrow(BadRequestException);
  });
});

describe('canonicalJson and digest', () => {
  it('sorts keys at every depth, drops undefined, keeps array order', () => {
    expect(canonicalJson({ b: 1, a: { d: [2, 1], c: undefined } })).toBe(
      '{"a":{"d":[2,1]},"b":1}',
    );
    expect(canonicalJson(undefined)).toBe('null');
    expect(canonicalJson(null)).toBe('null');
  });
  it('digest is stable across key order and differs by operation', () => {
    const a = rulesIntentDigest('op', { x: 1, y: 2 });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(rulesIntentDigest('op', { y: 2, x: 1 })).toBe(a);
    expect(rulesIntentDigest('other', { x: 1, y: 2 })).not.toBe(a);
  });
});

describe('paging helpers', () => {
  it('boundedLimit defaults and caps', () => {
    expect(boundedLimit(undefined)).toBe(25);
    expect(boundedLimit(0)).toBe(25);
    expect(boundedLimit(1.5)).toBe(25);
    expect(boundedLimit(50)).toBe(50);
    expect(boundedLimit(500)).toBe(100);
  });
  it('keysetPage emits a cursor only when more rows exist', () => {
    expect(keysetPage([1, 2, 3], 2, String)).toEqual({
      items: [1, 2],
      next_cursor: '2',
    });
    expect(keysetPage([1, 2], 2, String)).toEqual({
      items: [1, 2],
      next_cursor: null,
    });
    expect(keysetPage<number>([], 0, String)).toEqual({
      items: [],
      next_cursor: null,
    });
  });
  it('idCursor accepts only UUIDs', () => {
    expect(idCursor(undefined)).toBeUndefined();
    expect(idCursor(ORG)).toBe(ORG);
    expect(() => idCursor('12')).toThrow(BadRequestException);
  });
  it('versionCursor accepts positive integers', () => {
    expect(versionCursor(undefined)).toBeUndefined();
    expect(versionCursor('3')).toBe(3);
    for (const bad of ['0', '-1', '1.5', 'x'])
      expect(() => versionCursor(bad)).toThrow(BadRequestException);
  });
});

describe('appendVersion', () => {
  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
  const build = (txImpl: (cb: (tx: unknown) => unknown) => unknown) => {
    const auditCreate = jest.fn().mockResolvedValue({});
    const tx = { audit_logs: { create: auditCreate } };
    const prisma = {
      $transaction: jest.fn(
        (cb: (t: unknown) => unknown) => txImpl(cb) ?? cb(tx),
      ),
    };
    return { prisma, auditCreate, tx };
  };
  const input = (over: Record<string, unknown> = {}) => ({
    baseVersionNo: 0,
    digest: 'D',
    findIntent: jest.fn().mockResolvedValue(null),
    findLatest: jest.fn().mockResolvedValue(null),
    create: jest
      .fn()
      .mockResolvedValue({ id: 'v1', version_no: 1, intent_digest: 'D' }),
    audit: { action: 'A', resourceType: 'R' },
    ...over,
  });
  const run = (p: unknown, i: unknown) =>
    appendVersion(p as never, ctx, i as never);

  it('creates the first version, audits it in the same transaction with scope', async () => {
    const { prisma, auditCreate } = build(() => undefined);
    const i = input();
    const res = await run(prisma, i);
    expect(res).toEqual({
      row: { id: 'v1', version_no: 1, intent_digest: 'D' },
      replayed: false,
    });
    expect(i.create).toHaveBeenCalledWith(expect.anything(), 1, null);
    expect(auditCreate.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      user_id: 'u1',
      school_id: ORG,
      action: 'A',
      resource_type: 'R',
      resource_id: 'v1',
      status: 'success',
      changes: { version_no: 1, supersedes_id: null },
    });
  });

  it('replays an identical prior intent and conflicts on a different digest', async () => {
    const { prisma } = build(() => undefined);
    const prior = { id: 'p', version_no: 1, intent_digest: 'D' };
    expect(
      await run(
        prisma,
        input({ findIntent: jest.fn().mockResolvedValue(prior) }),
      ),
    ).toEqual({ row: prior, replayed: true });
    await expect(
      run(
        prisma,
        input({
          findIntent: jest
            .fn()
            .mockResolvedValue({ ...prior, intent_digest: 'X' }),
        }),
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('409s on a stale base version and supersedes the latest otherwise', async () => {
    const { prisma } = build(() => undefined);
    await expect(
      run(
        prisma,
        input({
          findLatest: jest.fn().mockResolvedValue({ id: 'l', version_no: 4 }),
        }),
      ),
    ).rejects.toMatchObject({
      response: { details: { current_version_no: 4 } },
    });
    const i = input({
      baseVersionNo: 4,
      findLatest: jest.fn().mockResolvedValue({ id: 'l', version_no: 4 }),
    });
    await run(prisma, i);
    expect(i.create).toHaveBeenCalledWith(expect.anything(), 5, 'l');
  });

  it('rethrows non-unique errors', async () => {
    const { prisma } = build(() => Promise.reject(new Error('boom')));
    await expect(run(prisma, input())).rejects.toThrow('boom');
  });

  it('after a unique race: replays the winner of the same intent', async () => {
    const { prisma } = build(() => Promise.reject(unique()));
    const raced = { id: 'r', version_no: 1, intent_digest: 'D' };
    const findIntent = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(raced);
    expect(await run(prisma, input({ findIntent }))).toEqual({
      row: raced,
      replayed: true,
    });
  });

  it('after a unique race: conflicting intent, or a version conflict', async () => {
    const { prisma } = build(() => Promise.reject(unique()));
    const diff = { id: 'r', version_no: 1, intent_digest: 'Z' };
    await expect(
      run(
        prisma,
        input({
          findIntent: jest
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(diff),
        }),
      ),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      run(
        prisma,
        input({
          findLatest: jest.fn().mockResolvedValue({ id: 'l', version_no: 7 }),
        }),
      ),
    ).rejects.toMatchObject({
      response: { details: { current_version_no: 7 } },
    });
    await expect(run(prisma, input())).rejects.toMatchObject({
      response: { details: { current_version_no: null } },
    });
  });
});
