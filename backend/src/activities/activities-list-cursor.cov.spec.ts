import {
  decodeActivityListCursor,
  encodeActivityListCursor,
} from './activities-list-cursor.helper';
import { ErrorCode } from '../common/errors/error-codes';

const scope = { tenantId: 't1', organizationId: 'o1' } as never;
const otherScope = { tenantId: 't1', organizationId: 'o2' } as never;
const ID = '11111111-1111-4111-8111-111111111111';
const key = { createdAt: new Date('2026-11-18T10:00:00.000Z'), id: ID };
const b64 = (v: unknown) =>
  Buffer.from(JSON.stringify(v), 'utf8').toString('base64url');
const bad = { code: ErrorCode.VALIDATION_FIELD_INVALID };

describe('activity list cursor', () => {
  it('round-trips and treats an absent cursor as the first page', () => {
    const cursor = encodeActivityListCursor(
      'events' as never,
      scope,
      { status: 'x' },
      key,
    );
    expect(
      decodeActivityListCursor(
        'events' as never,
        scope,
        { status: 'x' },
        cursor,
      ),
    ).toEqual(key);
    expect(
      decodeActivityListCursor('events' as never, scope, {}, undefined),
    ).toBeUndefined();
  });

  it('rejects a cursor bound to another school or filter', () => {
    const cursor = encodeActivityListCursor(
      'events' as never,
      scope,
      { status: 'x' },
      key,
    );
    expect(() =>
      decodeActivityListCursor(
        'events' as never,
        otherScope,
        { status: 'x' },
        cursor,
      ),
    ).toThrow(expect.objectContaining(bad));
    expect(() =>
      decodeActivityListCursor(
        'events' as never,
        scope,
        { status: 'y' },
        cursor,
      ),
    ).toThrow(expect.objectContaining(bad));
  });

  it('rejects malformed shapes: empty, illegal characters, non-object JSON, bad fields, bad dates', () => {
    const decode = (c: string) => () =>
      decodeActivityListCursor('events' as never, scope, {}, c);
    expect(decode('')).toThrow(expect.objectContaining(bad));
    expect(decode('not valid!')).toThrow(expect.objectContaining(bad));
    expect(decode('a'.repeat(5000))).toThrow(expect.objectContaining(bad));
    expect(
      decode(Buffer.from('not json', 'utf8').toString('base64url')),
    ).toThrow(expect.objectContaining(bad));
    expect(decode(b64(null))).toThrow(expect.objectContaining(bad));
    expect(decode(b64(5))).toThrow(expect.objectContaining(bad));
    expect(
      decode(b64({ v: 2, t: key.createdAt.toISOString(), i: ID, d: 'x' })),
    ).toThrow(expect.objectContaining(bad));
    expect(
      decode(b64({ v: 1, t: key.createdAt.toISOString(), i: 'nope', d: 'x' })),
    ).toThrow(expect.objectContaining(bad));
    expect(decode(b64({ v: 1, t: 'not-a-date', i: ID, d: 'x' }))).toThrow(
      expect.objectContaining(bad),
    );
    expect(decode(b64({ v: 1, t: '2026-11-18', i: ID, d: 'x' }))).toThrow(
      expect.objectContaining(bad),
    );
  });
});
