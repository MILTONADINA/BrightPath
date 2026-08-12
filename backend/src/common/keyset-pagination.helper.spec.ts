import { BadRequestException } from '@nestjs/common';
import {
  createdAtCursorFilter,
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
  toCursorPage,
} from './keyset-pagination.helper';

describe('stable keyset pagination helpers', () => {
  const timestamp = new Date('2026-01-02T03:04:05.000Z');

  it('round-trips date, string, and null cursor timestamps', () => {
    const dateCursor = encodeCreatedAtCursor({
      id: 'row-date',
      created_at: timestamp,
    });
    const stringCursor = encodeCreatedAtCursor({
      id: 'row-string',
      created_at: timestamp.toISOString(),
    });
    const nullCursor = encodeCreatedAtCursor({
      id: 'row-null',
      created_at: null,
    });

    expect(decodeCreatedAtCursor()).toBeNull();
    expect(decodeCreatedAtCursor(dateCursor)).toEqual({
      id: 'row-date',
      createdAt: timestamp,
    });
    expect(decodeCreatedAtCursor(stringCursor)).toEqual({
      id: 'row-string',
      createdAt: timestamp,
    });
    expect(decodeCreatedAtCursor(nullCursor)).toEqual({
      id: 'row-null',
      createdAt: null,
    });
  });

  it.each([
    'not-json',
    Buffer.from(
      JSON.stringify({ version: 2, createdAt: null, id: 'row' }),
    ).toString('base64url'),
    Buffer.from(
      JSON.stringify({ version: 1, createdAt: null, id: '' }),
    ).toString('base64url'),
    Buffer.from(
      JSON.stringify({ version: 1, createdAt: 123, id: 'row' }),
    ).toString('base64url'),
    Buffer.from(
      JSON.stringify({ version: 1, createdAt: 'invalid', id: 'row' }),
    ).toString('base64url'),
    'x'.repeat(2049),
  ])('rejects malformed opaque cursor %#', (cursor) => {
    expect(() => decodeCreatedAtCursor(cursor)).toThrow(BadRequestException);
  });

  it('builds strict tuple filters in both directions', () => {
    const cursor = { createdAt: timestamp, id: 'row-b' };
    expect(createdAtCursorFilter(null, 'asc')).toEqual({});
    expect(createdAtCursorFilter(cursor, 'asc')).toEqual({
      OR: [
        { created_at: { gt: timestamp } },
        { created_at: timestamp, id: { gt: 'row-b' } },
      ],
    });
    expect(createdAtCursorFilter(cursor, 'desc', true)).toEqual({
      OR: [
        { created_at: { lt: timestamp } },
        { created_at: timestamp, id: { lt: 'row-b' } },
        { created_at: null },
      ],
    });
  });

  it('handles nullable boundaries explicitly', () => {
    const cursor = { createdAt: null, id: 'row-b' };
    expect(createdAtCursorFilter(cursor, 'desc', true)).toEqual({
      created_at: null,
      id: { lt: 'row-b' },
    });
    expect(() => createdAtCursorFilter(cursor, 'desc')).toThrow(
      BadRequestException,
    );
  });

  it('returns exact tagged content and only emits a cursor when another row exists', () => {
    const rows = ['a', 'b', 'c'].map((id) => ({
      id,
      created_at: timestamp,
    }));
    const page = toCursorPage(rows, 2, 3);
    expect(page.data).toHaveLength(2);
    expect(page.data.map((row) => row.id)).toEqual(['a', 'b']);
    expect(page.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
    expect(decodeCreatedAtCursor(page.meta.nextCursor!)).toEqual({
      id: 'b',
      createdAt: timestamp,
    });

    expect(toCursorPage(rows.slice(0, 1), 2, 1)).toEqual({
      data: [rows[0]],
      meta: { total: 1, limit: 2, hasMore: false, nextCursor: null },
    });
  });
});
