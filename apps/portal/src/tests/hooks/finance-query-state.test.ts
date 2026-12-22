import { describe, expect, it } from "vitest";

import { assertAuthoritativeFinancePages } from "@/hooks/finance-query-state";

describe("assertAuthoritativeFinancePages", () => {
  it("permits count-free invoice traversal only with its explicit cursor-only contract", () => {
    const pages = [
      { data: [{ id: 'invoice-1' }], meta: { generation: 'a'.repeat(32), hasMore: true, nextCursor: 'page-2' } },
      { data: [{ id: 'invoice-2' }], meta: { generation: 'a'.repeat(32), hasMore: false, nextCursor: null } },
    ];
    expect(() => assertAuthoritativeFinancePages(pages)).toThrow('Finance pagination omitted the authoritative total');
    expect(() => assertAuthoritativeFinancePages(pages.slice(0, 1), { cursorOnly: true, generationBound: true })).not.toThrow();
    expect(() => assertAuthoritativeFinancePages(pages, { cursorOnly: true, generationBound: true })).not.toThrow();
    expect(() => assertAuthoritativeFinancePages([
      pages[0], { ...pages[1], meta: { ...pages[1].meta, generation: 'b'.repeat(32) } },
    ], { cursorOnly: true, generationBound: true })).toThrow('Finance pagination metadata changed between pages');
  });

  it("preserves a verified empty terminal snapshot", () => {
    expect(() =>
      assertAuthoritativeFinancePages([
        {
          data: [],
          meta: { total: 0, hasMore: false, nextCursor: null },
        },
      ]),
    ).not.toThrow();
  });

  it("rejects an empty page that claims a further continuation", () => {
    expect(() =>
      assertAuthoritativeFinancePages([
        {
          data: [{ id: "row-1" }],
          meta: { total: 2, hasMore: true, nextCursor: "page-2" },
        },
        {
          data: [],
          meta: { total: 2, hasMore: true, nextCursor: "page-3" },
        },
      ]),
    ).toThrow("Finance pagination continuation did not contribute any rows");
  });
});
