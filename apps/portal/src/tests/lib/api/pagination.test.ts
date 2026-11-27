import { describe, expect, it, vi } from "vitest";
import {
  fetchAllPages,
  fetchAllNumberedRows,
  fetchAllRows,
  fetchAllWindowedRows,
  RowMaterializationLimitError,
} from "@/lib/api/pagination";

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
              nextCursor: data[data.length - 1],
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

  it("fails explicitly when a row endpoint returns a malformed body", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: null });

    await expect(
      fetchAllRows(fetchPage, { resource: "IT support tickets" })
    ).rejects.toThrow("IT support tickets pagination omitted its row array");
  });

  it("fails loudly on an empty page that claims more rows exist", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: [1], meta: { hasMore: true, nextCursor: "one" } },
      })
      .mockResolvedValueOnce({
        data: { data: [], meta: { hasMore: true } },
      });

    await expect(fetchAllRows(fetchPage)).rejects.toThrow(
      "claimed more rows but returned an empty page",
    );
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

  it("fails closed instead of materializing rows beyond the caller ceiling", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: [1, 2], meta: { hasMore: true, nextCursor: "two" } },
      })
      .mockResolvedValueOnce({
        data: { data: [3], meta: { hasMore: false } },
      });

    const result = fetchAllRows(fetchPage, {
      maxRows: 2,
      resource: "Payment export",
    });

    await expect(result).rejects.toEqual(
      expect.objectContaining<Partial<RowMaterializationLimitError>>({
        name: "RowMaterializationLimitError",
        resource: "Payment export",
        limit: 2,
      }),
    );
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("enforces the shared default ceiling for callers that omit options", async () => {
    const first = Array.from({ length: 10_000 }, (_, index) => index);
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: first, meta: { hasMore: true, nextCursor: "row-10000" } },
      })
      .mockResolvedValueOnce({
        data: { data: [10_000], meta: { hasMore: false } },
      });

    await expect(fetchAllRows(fetchPage)).rejects.toThrow(
      "Paginated request has more than 10000 matching rows",
    );
  });

  it("applies the same fail-closed ceiling to numbered exhaustive reads", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: { data: [1, 2], meta: { page: 1, limit: 2, hasMore: true } },
      })
      .mockResolvedValueOnce({
        data: { data: [3], meta: { page: 2, limit: 2, hasMore: false } },
      });

    await expect(
      fetchAllNumberedRows(fetchPage, { maxRows: 2, resource: "Enrollment list" }),
    ).rejects.toThrow("Enrollment list has more than 2 matching rows");
  });

  it("rejects a malformed numbered row page with the resource context", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: null });

    await expect(
      fetchAllNumberedRows(fetchPage, { resource: "Academic programs" }),
    ).rejects.toThrow("Academic programs pagination omitted its row array");
  });

  it("applies the throwing ceiling to callers that retain whole pages", async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      data: {
        data: [1, 2, 3],
        meta: { hasMore: false },
      },
    });

    await expect(
      fetchAllPages<number[]>(fetchPage, (page) => page.length === 0, {
        maxRows: 2,
        resource: "Statement page materialization",
      }),
    ).rejects.toThrow("Statement page materialization has more than 2 matching rows");
  });
});

describe("fetchAllWindowedRows", () => {
  const rows = (n: number, tag = "r") => Array.from({ length: n }, (_, i) => `${tag}${i}`);

  it("stops after a page shorter than the window", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: rows(3) });
    await expect(fetchAllWindowedRows(fetchPage)).resolves.toHaveLength(3);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(1, 100);
  });

  it("requests page + 1 after a full page and concatenates in order", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: rows(100, "a") })
      .mockResolvedValueOnce({ data: rows(100, "b") })
      .mockResolvedValueOnce({ data: rows(1, "c") });
    const result = await fetchAllWindowedRows(fetchPage);
    expect(result).toHaveLength(201);
    expect(result[100]).toBe("b0");
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2, 3]);
  });

  it("an exactly-full last page costs one extra empty read, never a truncation", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: rows(100) })
      .mockResolvedValueOnce({ data: [] });
    await expect(fetchAllWindowedRows(fetchPage)).resolves.toHaveLength(100);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("rejects a response without a row array", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: null });
    await expect(
      fetchAllWindowedRows(fetchPage, { resource: "Class roster" }),
    ).rejects.toThrow("Class roster pagination omitted its row array");
  });

  it("stops at the materialization ceiling instead of paging forever", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: rows(100) });
    await expect(
      fetchAllWindowedRows(fetchPage, { maxRows: 150, resource: "Roster" }),
    ).rejects.toThrow("Roster has more than 150 matching rows");
  });
});
