import { describe, expect, it, vi } from "vitest";
import { fetchAllRows } from "@/lib/api/pagination";

describe("fetchAllRows", () => {
  it.each([
    ["insertion", (rows: string[]) => ["inserted-before", ...rows]],
    ["deletion", (rows: string[]) => rows.slice(1)],
  ])(
    "does not duplicate or skip unchanged tagged rows after a live %s before the next read",
    async (_label, mutate) => {
      const expected = ["row-a", "row-b", "row-c", "row-d"];
      let liveRows = [...expected];
      let reads = 0;
      const fetchPage = vi.fn(async (position?: number | string) => {
        const start = typeof position === "number"
          ? (position - 1) * 2
          : position
            ? liveRows.indexOf(position) + 1
            : 0;
        const data = liveRows.slice(start, start + 2);
        reads += 1;
        if (reads === 1) liveRows = mutate(liveRows);
        return {
          data: {
            data,
            meta: {
              hasMore: start + data.length < liveRows.length,
              nextCursor: data.at(-1),
            },
          },
        };
      });

      const rows = await fetchAllRows(fetchPage);

      expect(rows).toHaveLength(expected.length);
      expect(rows).toEqual(expected);
    },
  );

  it("collects every page while meta.hasMore is true", async () => {
    const first = Array.from({ length: 100 }, (_, index) => index + 1);
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: first, meta: { hasMore: true, nextCursor: "row-100" } },
      })
      .mockResolvedValueOnce({
        data: { data: [101], meta: { hasMore: false } },
      });

    const rows = await fetchAllRows(fetchPage);

    expect(rows).toHaveLength(101);
    expect(rows.length).toBeGreaterThan(100);
    expect(rows).toEqual([...first, 101]);
    expect(fetchPage).toHaveBeenNthCalledWith(1, undefined);
    expect(fetchPage).toHaveBeenNthCalledWith(2, "row-100");
  });

  it("preserves a single tagged page", async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      data: { data: ["only-a", "only-b"], meta: { hasMore: false } },
    });

    await expect(fetchAllRows(fetchPage)).resolves.toEqual(["only-a", "only-b"]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("returns an empty array for an empty first page", async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      data: { data: [], meta: { hasMore: false } },
    });

    await expect(fetchAllRows(fetchPage)).resolves.toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("stops on an empty page even when stale metadata says more pages exist", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: [1], meta: { hasMore: true, nextCursor: "one" } },
      })
      .mockResolvedValueOnce({
        data: { data: [], meta: { hasMore: true } },
      });

    await expect(fetchAllRows(fetchPage)).resolves.toEqual([1]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("fails loudly when hasMore has no advancing cursor", async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      data: { data: ["tagged"], meta: { hasMore: true } },
    });

    await expect(fetchAllRows(fetchPage)).rejects.toThrow(
      "Paginated response did not advance its cursor",
    );
  });
});
