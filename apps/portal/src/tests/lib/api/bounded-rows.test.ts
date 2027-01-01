/**
 * INV-TRUTH-006 — a completeness fix MUST NOT become an unbounded
 * materialisation.
 *
 * The platform audit-log search and the security audit trail both replaced a
 * capped read with a cursor walk to exhaustion. Both are platform-wide,
 * tenant-independent and never pruned, and BOTH are reachable with no
 * predicate at all: every `SearchAuditLogsDto` field is optional (so
 * `buildAuditLogWhere` produces `where = {}` on the page's default mount) and
 * `/platform/audit-logs/security` accepts only limit + after. The walk has to
 * carry a ceiling the request cannot exceed, and exceeding it must be an
 * ERROR — silently truncating would just restore the wrong "complete" answer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { assertRowCeiling, fetchBoundedRows, RowCeilingExceededError } from '@/lib/api/bounded-rows';
import {
  fetchAllFilteredAuditLogs,
  AUDIT_LOG_MAX_ROWS,
} from '@/lib/api/platform/audit-log-pages';
import {
  fetchSecurityAuditLogs,
  SECURITY_AUDIT_MAX_ROWS,
} from '@/lib/api/platform/core';

/** An endpoint that always claims another page — i.e. an unbounded table. */
function endlessFeed(pageSize: number) {
  let served = 0;
  return () => {
    const rows = Array.from({ length: pageSize }, (_, i) => ({ id: `row-${served + i}` }));
    served += pageSize;
    return Promise.resolve({
      data: {
        data: rows,
        meta: { hasMore: true, nextCursor: `cursor-${served}` },
      },
    });
  };
}

describe('fetchBoundedRows', () => {
  it('returns every row when the feed ends under the ceiling', async () => {
    let page = 0;
    const rows = await fetchBoundedRows<{ id: string }>('Test feed', 100, () => {
      page += 1;
      return Promise.resolve({
        data: {
          data: [{ id: `r${page}` }],
          meta: { hasMore: page < 3, nextCursor: page < 3 ? `c${page}` : null },
        },
      });
    });

    expect(rows.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
  });

  it('throws rather than materialising past the ceiling', async () => {
    const fetchPage = endlessFeed(10);

    await expect(fetchBoundedRows('Test feed', 25, fetchPage)).rejects.toBeInstanceOf(
      RowCeilingExceededError,
    );
  });

  it('names the ceiling so the caller can tell the operator what to narrow', async () => {
    await expect(fetchBoundedRows('Test feed', 25, endlessFeed(10))).rejects.toThrow(
      /more than 25 matching rows/,
    );
  });

  it('never silently truncates: no partial result is returned on breach', async () => {
    const result = await fetchBoundedRows('Test feed', 25, endlessFeed(10)).catch(
      (error: unknown) => error,
    );

    expect(Array.isArray(result)).toBe(false);
    expect(result).toBeInstanceOf(RowCeilingExceededError);
  });

  it('rejects a feed that claims more rows but stops advancing its cursor', async () => {
    await expect(
      fetchBoundedRows('Test feed', 1000, () =>
        Promise.resolve({
          data: { data: [{ id: 'a' }], meta: { hasMore: true, nextCursor: null } },
        }),
      ),
    ).rejects.toThrow(/did not advance its cursor/);
  });
});

describe('platform audit walks are bounded', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  function endlessEndpoint(pageSize: number) {
    let served = 0;
    mockGet.mockImplementation(() => {
      const rows = Array.from({ length: pageSize }, (_, i) => ({ id: `a${served + i}` }));
      served += pageSize;
      return Promise.resolve({
        data: { data: rows, meta: { hasMore: true, nextCursor: `c-${served}` } },
      });
    });
    return () => served;
  }

  it('the unfiltered audit-log search fails loudly instead of walking all of history', async () => {
    const servedSoFar = endlessEndpoint(500);

    await expect(fetchAllFilteredAuditLogs({})).rejects.toBeInstanceOf(
      RowCeilingExceededError,
    );
    // It stopped at the ceiling instead of paging forever.
    expect(servedSoFar()).toBeLessThanOrEqual(AUDIT_LOG_MAX_ROWS + 500);
  });

  it('the security audit trail fails loudly instead of loading the whole platform history', async () => {
    const servedSoFar = endlessEndpoint(500);

    await expect(fetchSecurityAuditLogs()).rejects.toBeInstanceOf(
      RowCeilingExceededError,
    );
    expect(servedSoFar()).toBeLessThanOrEqual(SECURITY_AUDIT_MAX_ROWS + 500);
  });

  it('still returns a complete result that fits under the ceiling', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 'a1' }, { id: 'a2' }],
        meta: { hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchAllFilteredAuditLogs({ search: 'LOGIN' })).resolves.toEqual([
      { id: 'a1' },
      { id: 'a2' },
    ]);
  });
});

describe('assertRowCeiling (INV-TRUTH-006)', () => {
  it('lets the last allowed row in and refuses the page that would pass the ceiling', () => {
    expect(() => assertRowCeiling('Approvers', 3, 2, 5)).not.toThrow();
    expect(() => assertRowCeiling('Approvers', 4, 2, 5)).toThrow(RowCeilingExceededError);
  });
});
