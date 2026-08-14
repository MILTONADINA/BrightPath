import { BadRequestException } from '@nestjs/common';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
  toCursorPage,
} from './keyset-pagination.helper';

describe('stable keyset pagination helpers', () => {
  const timestamp = new Date('2026-01-02T03:04:05.000Z');

  it('round-trips boundary identity and accepts legacy v1 cursors by id', () => {
    const dateCursor = encodeCreatedAtCursor({
      id: 'row-date',
      created_at: timestamp,
    });
    const legacyCursor = Buffer.from(
      JSON.stringify({
        version: 1,
        createdAt: '2026-01-02T03:04:05.123Z',
        id: 'row-legacy',
      }),
    ).toString('base64url');

    expect(decodeCreatedAtCursor()).toBeNull();
    expect(decodeCreatedAtCursor(dateCursor)).toEqual({ id: 'row-date' });
    expect(decodeCreatedAtCursor(legacyCursor)).toEqual({ id: 'row-legacy' });
    expect(
      JSON.parse(Buffer.from(dateCursor, 'base64url').toString('utf8')),
    ).toEqual({ version: 2, id: 'row-date' });
  });

  it.each([
    'not-json',
    Buffer.from(
      JSON.stringify({ version: 2, createdAt: null, id: 'row' }),
    ).toString('base64url'),
    Buffer.from(
      JSON.stringify({ version: 3, id: 'row', position: 'after' }),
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

  it('asks the database to resolve the exact boundary and skips only that row', () => {
    expect(createdAtCursorArgs(null)).toEqual({});
    expect(createdAtCursorArgs({ id: 'row-b' })).toEqual({
      cursor: { id: 'row-b' },
      skip: 1,
    });
    expect(
      createdAtCursorArgs({ id: 'first-unseen', inclusive: true }),
    ).toEqual({
      cursor: { id: 'first-unseen' },
      skip: 0,
    });
  });

  it('returns tagged rows sharing a microsecond timestamp exactly once across a page boundary', () => {
    const rawRows = [
      ['row-a', 'shared-123456-a'],
      ['row-b', 'shared-123456-b'],
      ['row-c', 'shared-123456-c'],
      ['row-d', 'later-123457'],
      ['row-e', 'latest-123458'],
    ].map(([id, tag], index) => ({
      id,
      tag,
      rawCreatedAt:
        index < 3
          ? '2026-01-02T03:04:05.123456Z'
          : `2026-01-02T03:04:05.12345${index + 3}Z`,
    }));
    const seen: string[] = [];
    let after: string | null = null;

    do {
      const cursor = decodeCreatedAtCursor(after ?? undefined);
      const args = createdAtCursorArgs(cursor);
      const cursorIndex = args.cursor
        ? rawRows.findIndex((row) => row.id === args.cursor.id)
        : 0;
      const prismaRows = (cursorIndex < 0 ? [] : rawRows)
        .slice(
          cursorIndex + (args.skip ?? 0),
          cursorIndex + (args.skip ?? 0) + 3,
        )
        .map((row) => ({
          id: row.id,
          tag: row.tag,
          // This faithfully models Prisma's lossy timestamptz(6) -> Date value.
          created_at: new Date(row.rawCreatedAt),
        }));
      const page = toCursorPage(prismaRows, 2, rawRows.length);
      expect(page.data).toHaveLength(Math.min(2, rawRows.length - seen.length));
      seen.push(...page.data.map((row) => row.tag));
      after = page.meta.nextCursor;
    } while (after);

    expect(seen).toHaveLength(5);
    expect(seen).toEqual([
      'shared-123456-a',
      'shared-123456-b',
      'shared-123456-c',
      'later-123457',
      'latest-123458',
    ]);
    expect(
      Object.fromEntries(
        seen.map((tag) => [tag, seen.filter((value) => value === tag).length]),
      ),
    ).toEqual({
      'shared-123456-a': 1,
      'shared-123456-b': 1,
      'shared-123456-c': 1,
      'later-123457': 1,
      'latest-123458': 1,
    });
  });

  it('preserves exact page content and emits a cursor only when another row exists', () => {
    const rows = ['a', 'b', 'c'].map((id) => ({
      id,
      created_at: timestamp,
    }));
    const page = toCursorPage(rows, 2, 3);
    expect(page.data).toHaveLength(2);
    expect(page.data.map((row) => row.id)).toEqual(['a', 'b']);
    expect(page.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
    expect(decodeCreatedAtCursor(page.meta.nextCursor!)).toEqual({
      id: 'c',
      inclusive: true,
    });

    expect(toCursorPage(rows.slice(0, 1), 2, 1)).toEqual({
      data: [rows[0]],
      meta: { total: 1, limit: 2, hasMore: false, nextCursor: null },
    });
  });

  it('continues at the first unseen row after the returned boundary is deleted', () => {
    let rows = ['a', 'b', 'c', 'd', 'e'].map((id, index) => ({
      id,
      tag: `tag-${id}`,
      created_at: new Date(timestamp.getTime() + index),
    }));
    const first = toCursorPage(rows.slice(0, 3), 2, rows.length);

    expect(first.data.map((row) => row.tag)).toEqual(['tag-a', 'tag-b']);

    rows = rows.filter((row) => row.id !== 'b');
    const cursor = decodeCreatedAtCursor(first.meta.nextCursor!);
    const args = createdAtCursorArgs(cursor);
    const cursorIndex = rows.findIndex((row) => row.id === args.cursor?.id);
    const databaseRows =
      cursorIndex < 0
        ? []
        : rows.slice(
            cursorIndex + (args.skip ?? 0),
            cursorIndex + (args.skip ?? 0) + 3,
          );
    const second = toCursorPage(databaseRows, 2, rows.length);

    expect(second.data).toHaveLength(2);
    expect(second.data.map((row) => row.tag)).toEqual(['tag-c', 'tag-d']);
    expect(second.meta.hasMore).toBe(true);
    expect(decodeCreatedAtCursor(second.meta.nextCursor!)).toEqual({
      id: 'e',
      inclusive: true,
    });
  });
});
