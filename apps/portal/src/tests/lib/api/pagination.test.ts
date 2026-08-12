import { describe, expect, it, vi } from "vitest";
import { fetchAllRows } from "@/lib/api/pagination";

describe("fetchAllRows", () => {
  it("collects every page while meta.hasMore is true", async () => {
    const first = Array.from({ length: 100 }, (_, index) => index + 1);
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: first, meta: { hasMore: true } },
      })
      .mockResolvedValueOnce({
        data: { data: [101], meta: { hasMore: false } },
      });

    const rows = await fetchAllRows(fetchPage);

    expect(rows).toHaveLength(101);
    expect(rows.length).toBeGreaterThan(100);
    expect(fetchPage).toHaveBeenNthCalledWith(1, 1);
    expect(fetchPage).toHaveBeenNthCalledWith(2, 2);
  });

  it("stops on an empty page even when stale metadata says more pages exist", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: [1], meta: { hasMore: true } },
      })
      .mockResolvedValueOnce({
        data: { data: [], meta: { hasMore: true } },
      });

    await expect(fetchAllRows(fetchPage)).resolves.toEqual([1]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });
});
