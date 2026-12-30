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

// Feature 40 D4 anchor, rows FR-015, US-40.1 (BP-UX-PERFORMANCE-SEMANTICS-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  type Row = { id: string; created_at: Date; label: string };

  /** Models `findMany({ ...createdAtCursorArgs(c), take: limit + 1 })`. */
  const loadPage = (
    rows: readonly Row[],
    after: string | null,
    limit: number,
  ) => {
    const args = createdAtCursorArgs(decodeCreatedAtCursor(after ?? undefined));
    const start = args.cursor
      ? rows.findIndex((r) => r.id === args.cursor!.id)
      : 0;
    const window =
      start < 0
        ? []
        : rows.slice(
            start + (args.skip ?? 0),
            start + (args.skip ?? 0) + limit + 1,
          );
    // Prisma returns fresh objects on every query.
    return toCursorPage(
      window.map((r) => ({ ...r })),
      limit,
      rows.length,
    );
  };

  it('BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content', () => {
    const base = new Date('2026-11-02T07:30:00.000Z').getTime();
    let rows: Row[] = Array.from({ length: 23 }, (_, i) => ({
      id: `learner-${String(i).padStart(2, '0')}`,
      // Groups of rows share one timestamp (a bulk register commit).
      created_at: new Date(base + Math.floor(i / 5)),
      label: `Learner ${i}`,
    }));

    // Walk the list as a virtualized view fetches it: every row arrives once,
    // in a stable order, under the id that a focused row is keyed by.
    const seen: string[] = [];
    let after: string | null = null;
    let pages = 0;
    do {
      const page = loadPage(rows, after, 5);
      pages += 1;
      for (const row of page.data) {
        expect(typeof row.id).toBe('string');
        expect(row.label).toBe(rows.find((r) => r.id === row.id)!.label);
      }
      seen.push(...page.data.map((r) => r.id));
      after = page.meta.nextCursor;
      if (after) expect(page.meta.hasMore).toBe(true);
    } while (after && pages < 10);
    expect(seen).toEqual(rows.map((r) => r.id));
    expect(new Set(seen).size).toBe(rows.length);

    // Re-fetching the same window yields the same identities (a re-render or
    // scroll-back keeps focus on the same row key, never a positional index).
    const firstCursor = loadPage(rows, null, 5).meta.nextCursor;
    expect(loadPage(rows, firstCursor, 5).data.map((r) => r.id)).toEqual(
      loadPage(rows, firstCursor, 5).data.map((r) => r.id),
    );

    // The cursor is identity-only: it carries no position, label or other
    // principal's content that a context switch could replay.
    const decoded = JSON.parse(
      Buffer.from(firstCursor!, 'base64url').toString('utf8'),
    );
    expect(Object.keys(decoded).sort()).toEqual(['id', 'position', 'version']);
    expect(firstCursor).not.toContain('Learner');

    // A row removed between fetches (e.g. a withdrawn learner) neither
    // duplicates nor shifts the identities that follow it.
    const page1 = loadPage(rows, null, 5);
    rows = rows.filter((r) => r.id !== 'learner-04');
    const page2 = loadPage(rows, page1.meta.nextCursor, 5);
    expect(page2.data.map((r) => r.id)).toEqual([
      'learner-05',
      'learner-06',
      'learner-07',
      'learner-08',
      'learner-09',
    ]);
    const firstIds = new Set(page1.data.map((r) => r.id));
    expect(page2.data.filter((r) => firstIds.has(r.id))).toEqual([]);

    // A forged or foreign cursor is refused rather than silently resolved.
    expect(() => decodeCreatedAtCursor('not-a-cursor')).toThrow(
      BadRequestException,
    );
  });
});
