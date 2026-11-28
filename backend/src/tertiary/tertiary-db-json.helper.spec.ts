import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { createIdempotent } from './tertiary-db.helper';
import { toJsonObject, toJsonValue } from './tertiary-json.helper';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('toJsonValue', () => {
  it('keeps JSON scalars, drops undefined members and nulls non-JSON values', () => {
    expect(toJsonValue(undefined)).toBeNull();
    expect(
      toJsonValue({ a: 1, b: undefined, c: [true, 's', null], d: { e: 2 } }),
    ).toEqual({ a: 1, c: [true, 's', null], d: { e: 2 } });
    expect(toJsonValue(() => 1)).toBeNull();
    expect(toJsonValue(Symbol('x'))).toBeNull();
    expect(toJsonValue(BigInt(1))).toBeNull();
  });

  it('toJsonObject keeps a validated object body as the same JSON object', () => {
    const body = {
      calculation_version: 'v1',
      nested: { n: 2 },
      gone: undefined,
    };
    expect(toJsonObject(body)).toEqual({
      calculation_version: 'v1',
      nested: { n: 2 },
    });
    expect(toJsonObject({})).toEqual({});
  });
});

describe('createIdempotent', () => {
  it('replays the row a concurrent duplicate committed', async () => {
    const row = { id: 'r', k: 1 };
    const find = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    await expect(
      createIdempotent({
        find,
        expected: { k: 1 },
        create: () => Promise.reject(unique()),
      }),
    ).resolves.toEqual({ row, replayed: true });
  });

  it('a lost unique race with no row for the intent is a state conflict', async () => {
    const find = jest.fn().mockResolvedValue(null);
    await expect(
      createIdempotent({
        find,
        expected: {},
        create: () => Promise.reject(unique()),
        conflictMessage: 'busy',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_STATE_CONFLICT,
      message: 'busy',
    });
    await expect(
      createIdempotent({
        find,
        expected: {},
        create: () => Promise.reject(unique()),
      }),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_STATE_CONFLICT });
  });

  it('rethrows non-unique errors untouched', async () => {
    const boom = new Error('db down');
    await expect(
      createIdempotent({
        find: () => Promise.resolve(null),
        expected: {},
        create: () => Promise.reject(boom),
      }),
    ).rejects.toBe(boom);
  });
});
