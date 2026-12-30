import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  profileQuery,
  getSlowQueries,
  getQueryStats,
  clearQueryProfiles,
  getOptimizationRecommendations,
} from '@/lib/database/query-profiler';

describe('query-profiler', () => {
  beforeEach(() => {
    clearQueryProfiles();
    vi.clearAllMocks();
  });

  // ------------------------------------------------------------------ profileQuery
  describe('profileQuery', () => {
    it('returns the result of the query function', async () => {
      const result = await profileQuery('students', 'select', async () => ['row1', 'row2']);
      expect(result).toEqual(['row1', 'row2']);
    });

    it('records a profile after a successful query', async () => {
      await profileQuery('teachers', 'select', async () => []);
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(1);
    });

    it('counts rows for array results', async () => {
      await profileQuery('classes', 'select', async () => ['a', 'b', 'c']);
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(1);
    });

    it('counts rows for { data: [] } shaped results', async () => {
      await profileQuery('grades', 'select', async () => ({ data: [1, 2, 3, 4] }));
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(1);
    });

    it('rethrows query errors', async () => {
      await expect(
        profileQuery('students', 'select', async () => {
          throw new Error('db error');
        })
      ).rejects.toThrow('db error');
    });

    it('does not record a profile on error', async () => {
      await profileQuery('table_a', 'insert', async () => 'ok').catch(() => {});
      try {
        await profileQuery('table_b', 'select', async () => { throw new Error('fail'); });
      } catch {
        // expected
      }
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(1); // only the successful one
    });

    it('accepts metadata with filters and hasIndex', async () => {
      await profileQuery(
        'students',
        'select',
        async () => [],
        { filters: [{ column: 'tenant_id', operator: 'eq' }], hasIndex: true }
      );
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(1);
    });
  });

  // ------------------------------------------------------------------ getQueryStats
  describe('getQueryStats', () => {
    it('returns zero stats when no profiles', () => {
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(0);
      expect(stats.slowQueries).toBe(0);
      expect(stats.averageDuration).toBe(0);
      expect(stats.slowestQuery).toBeNull();
      expect(stats.queriesByTable).toEqual({});
    });

    it('returns correct totalQueries count', async () => {
      await profileQuery('t1', 'select', async () => []);
      await profileQuery('t2', 'select', async () => []);
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(2);
    });

    it('groups queries by table', async () => {
      await profileQuery('students', 'select', async () => []);
      await profileQuery('students', 'insert', async () => ({}));
      await profileQuery('teachers', 'select', async () => []);
      const stats = getQueryStats();
      expect(stats.queriesByTable['students'].count).toBe(2);
      expect(stats.queriesByTable['teachers'].count).toBe(1);
    });

    it('calculates averageDuration as a number', async () => {
      await profileQuery('t', 'select', async () => []);
      const stats = getQueryStats();
      expect(typeof stats.averageDuration).toBe('number');
      expect(stats.averageDuration).toBeGreaterThanOrEqual(0);
    });

    it('identifies slowestQuery', async () => {
      await profileQuery('fast', 'select', async () => []);
      await profileQuery('slow', 'select', async () => []);
      const stats = getQueryStats();
      expect(stats.slowestQuery).not.toBeNull();
      expect(stats.slowestQuery).toHaveProperty('table');
    });
  });

  // ------------------------------------------------------------------ getSlowQueries
  describe('getSlowQueries', () => {
    it('returns empty array when no slow queries', async () => {
      await profileQuery('fast', 'select', async () => []);
      const slow = getSlowQueries();
      // Fast queries (< 1000ms) should not appear
      expect(slow).toEqual([]);
    });

    it('accepts a custom threshold', async () => {
      await profileQuery('t', 'select', async () => []);
      // With threshold 0, everything is "slow"
      const slow = getSlowQueries(0);
      expect(slow.length).toBeGreaterThan(0);
    });

    it('returns QueryProfile objects with expected shape', async () => {
      await profileQuery('students', 'select', async () => [], { hasIndex: false });
      const allSlow = getSlowQueries(0);
      expect(allSlow).toHaveLength(1);
      expect(allSlow[0]).toMatchObject({ table: 'students', operation: 'select', hasIndex: false });
      expect(typeof allSlow[0].duration).toBe('number');
      expect(allSlow[0].timestamp).toBeInstanceOf(Date);
    });
  });

  // ------------------------------------------------------------------ clearQueryProfiles
  describe('clearQueryProfiles', () => {
    it('resets stats to zero', async () => {
      await profileQuery('t', 'select', async () => []);
      clearQueryProfiles();
      const stats = getQueryStats();
      expect(stats.totalQueries).toBe(0);
    });

    it('clears slow queries', async () => {
      await profileQuery('t', 'select', async () => []);
      clearQueryProfiles();
      expect(getSlowQueries(0)).toHaveLength(0);
    });
  });

  // ------------------------------------------------------------------ getOptimizationRecommendations
  describe('getOptimizationRecommendations', () => {
    it('returns an array', () => {
      const recs = getOptimizationRecommendations();
      expect(Array.isArray(recs)).toBe(true);
    });

    it('returns empty array when no profiles', () => {
      const recs = getOptimizationRecommendations();
      expect(recs).toHaveLength(0);
    });

    // getOptimizationRecommendations reads queries slower than SLOW_QUERY_THRESHOLD (1000ms):
    // make one profiled query take 1500ms on the performance clock.
    async function profileSlowQuery(table: string, hasIndex: boolean) {
      const now = vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(1500);
      try {
        await profileQuery(table, 'select', async () => [], { hasIndex });
      } finally {
        now.mockRestore();
      }
    }

    it('recommends adding indexes for slow queries without indexes', async () => {
      await profileSlowQuery('students', false);
      await profileSlowQuery('invoices', true);
      const recs = getOptimizationRecommendations();
      expect(recs).toContainEqual({
        table: 'students',
        issue: 'Queries without indexes',
        recommendation: 'Add indexes on filtered columns for students',
        severity: 'medium',
      });
      expect(recs.some((r) => r.table === 'invoices' && r.issue === 'Queries without indexes')).toBe(false);
    });

    it('every recommendation has table, issue, recommendation, severity', async () => {
      await profileSlowQuery('students', false);
      const recs = getOptimizationRecommendations();
      expect(recs.length).toBeGreaterThan(0);
      for (const rec of recs) {
        expect(typeof rec.table).toBe('string');
        expect(typeof rec.issue).toBe('string');
        expect(typeof rec.recommendation).toBe('string');
        expect(['low', 'medium', 'high']).toContain(rec.severity);
      }
    });
  });
});
