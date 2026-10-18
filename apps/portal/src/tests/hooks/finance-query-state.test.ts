import { describe, expect, it } from "vitest";

import { assertAuthoritativeFinancePages } from "@/hooks/finance-query-state";

describe("assertAuthoritativeFinancePages", () => {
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
