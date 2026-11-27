import { PayloadTooLargeException } from '@nestjs/common';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from './materialization-limit.helper';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CursorListQueryDto } from './dto/cursor-list-query.dto';
import { PaginationQueryDto } from './dto/pagination.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from './keyset-pagination.helper';

describe('INV-TRUTH-006 exhaustive materialisation ceiling', () => {
  it('admits a page that reaches the fixed ceiling exactly', () => {
    expect(() =>
      assertMaterializationWithinLimit(199_999, 1, 'tenant report'),
    ).not.toThrow();
  });

  it('fails before a page would exceed the ceiling and tells callers to narrow', () => {
    expect(() =>
      assertMaterializationWithinLimit(200_000, 1, 'tenant report'),
    ).toThrow(PayloadTooLargeException);
    expect(() =>
      assertMaterializationWithinLimit(200_000, 1, 'tenant report'),
    ).toThrow(
      'tenant report exceeded the 200,000-row materialisation ceiling; narrow the request',
    );
  });

  it('charges eagerly materialised nested rows against the same ceiling', () => {
    const page = [{ children: [{ id: 1 }, { id: 2 }, { id: 3 }] }];
    const incoming = materializedPageWeight(page, (row) => row.children.length);

    expect(incoming).toBe(4);
    expect(() =>
      assertMaterializationWithinLimit(199_997, incoming, 'nested report'),
    ).toThrow(PayloadTooLargeException);
  });

  it.each([
    [-1, 1],
    [1, -1],
    [Number.MAX_SAFE_INTEGER + 1, 0],
  ])('fails closed for invalid row counts (%p, %p)', (current, incoming) => {
    expect(() =>
      assertMaterializationWithinLimit(current, incoming, 'tenant report'),
    ).toThrow(PayloadTooLargeException);
  });
});

// Feature 40 D4 anchor, rows FR-017, US-40.1 (BP-UX-RESPONSIVE-LAYOUT-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  type Row = { id: string; created_at: Date };
  const rowsOf = (n: number): Row[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `r-${i}`,
      created_at: new Date(1_700_000_000_000 + i),
    }));
  const pageOf = (
    rows: readonly Row[],
    after: string | null,
    limit: number,
  ) => {
    const args = createdAtCursorArgs(decodeCreatedAtCursor(after ?? undefined));
    const start = args.cursor
      ? rows.findIndex((r) => r.id === args.cursor!.id)
      : 0;
    const from = start + (args.skip ?? 0);
    return toCursorPage(rows.slice(from, from + limit + 1), limit, rows.length);
  };

  it('BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target', async () => {
    // A client page is at most 100 rows, whatever the screen width or text
    // scale asks for; 101 is refused, not silently clipped.
    for (const Dto of [CursorListQueryDto, PaginationQueryDto]) {
      expect(
        await validate(plainToInstance(Dto, { limit: '100' })),
      ).toHaveLength(0);
      const over = await validate(plainToInstance(Dto, { limit: '101' }));
      expect(over.map((e) => e.property)).toEqual(['limit']);
    }

    // Bounded pages keep every row reachable: a narrow phone page (10) and a
    // wide portal page (100) reach the same complete set, with a continuation
    // whenever a row remains and none after the last.
    const rows = rowsOf(257);
    for (const limit of [10, 25, 100]) {
      const seen: string[] = [];
      let after: string | null = null;
      let guard = 0;
      do {
        const page = pageOf(rows, after, limit);
        expect(page.data.length).toBeLessThanOrEqual(Math.min(limit, 100));
        expect(page.meta.total).toBe(rows.length);
        seen.push(...page.data.map((r) => r.id));
        expect(page.meta.hasMore).toBe(seen.length < rows.length);
        after = page.meta.nextCursor;
        guard += 1;
      } while (after && guard < 100);
      expect(seen).toEqual(rows.map((r) => r.id));
    }

    // An exhaustive read either holds the whole set or fails closed with an
    // instruction to narrow; it never returns a silently truncated result.
    const accumulate = (pages: number[]): number => {
      let held = 0;
      for (const incoming of pages) {
        assertMaterializationWithinLimit(held, incoming, 'class report');
        held += incoming;
      }
      return held;
    };
    expect(accumulate([100_000, 100_000])).toBe(200_000);
    expect(() => accumulate([100_000, 100_000, 1])).toThrow(
      PayloadTooLargeException,
    );
    expect(() => accumulate([100_000, 100_000, 1])).toThrow(
      /narrow the request/,
    );
    // Nested rows count too, so an eager relation cannot hide extra volume.
    expect(
      materializedPageWeight(
        [{ marks: [1, 2] }, { marks: [] }],
        (r) => r.marks.length,
      ),
    ).toBe(4);
  });
});
