/**
 * Query Profiler
 *
 * Tracks slow queries and provides optimization insights
 *
 * Features:
 * - Query timing
 * - Slow query detection
 * - Query pattern analysis
 * - Performance recommendations
 */

import { prodConsole } from "@/lib/production-logger";

export interface QueryProfile {
  table: string;
  operation: 'select' | 'insert' | 'update' | 'delete' | 'rpc';
  duration: number; // milliseconds
  filters?: Array<{ column: string; operator: string }>;
  hasIndex?: boolean;
  rowCount?: number;
  timestamp: Date;
}

const SLOW_QUERY_THRESHOLD = 1000; // 1 second
const queryProfiles: QueryProfile[] = [];
const MAX_PROFILES = 1000; // Keep last 1000 queries

/**
 * Profile a database query
 */
export async function profileQuery<T>(
  table: string,
  operation: QueryProfile['operation'],
  queryFn: () => Promise<T>,
  metadata?: {
    filters?: Array<{ column: string; operator: string }>;
    hasIndex?: boolean;
  }
): Promise<T> {
  const startTime = performance.now();
  let rowCount: number | undefined;

  try {
    const result = await queryFn();

    // Try to get row count if it's an array
    if (Array.isArray(result)) {
      rowCount = result.length;
    } else if (result && typeof result === 'object' && 'data' in result) {
      const data = (result as { data: unknown[] | null }).data;
      rowCount = data?.length;
    }

    const duration = performance.now() - startTime;

    const profile: QueryProfile = {
      table,
      operation,
      duration,
      filters: metadata?.filters,
      hasIndex: metadata?.hasIndex,
      rowCount,
      timestamp: new Date(),
    };

    // Store profile
    queryProfiles.push(profile);
    if (queryProfiles.length > MAX_PROFILES) {
      queryProfiles.shift(); // Remove oldest
    }

    // Log slow queries
    if (duration > SLOW_QUERY_THRESHOLD) {
      prodConsole.warn(`[Query Profiler] Slow query detected:`, {
        table,
        operation,
        duration: `${duration.toFixed(2)}ms`,
        rowCount,
        filters: metadata?.filters,
      });
    }

    return result;
  } catch (error) {
    const duration = performance.now() - startTime;
    prodConsole.error(`[Query Profiler] Query failed:`, {
      table,
      operation,
      duration: `${duration.toFixed(2)}ms`,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}

/**
 * Get slow queries
 */
export function getSlowQueries(threshold: number = SLOW_QUERY_THRESHOLD): QueryProfile[] {
  return queryProfiles.filter((p) => p.duration > threshold);
}

/**
 * Get query statistics
 */
export function getQueryStats(): {
  totalQueries: number;
  slowQueries: number;
  averageDuration: number;
  slowestQuery: QueryProfile | null;
  queriesByTable: Record<string, { count: number; avgDuration: number }>;
} {
  if (queryProfiles.length === 0) {
    return {
      totalQueries: 0,
      slowQueries: 0,
      averageDuration: 0,
      slowestQuery: null,
      queriesByTable: {},
    };
  }

  const slowQueries = queryProfiles.filter((p) => p.duration > SLOW_QUERY_THRESHOLD);
  const totalDuration = queryProfiles.reduce((sum, p) => sum + p.duration, 0);
  const averageDuration = totalDuration / queryProfiles.length;
  const slowestQuery = queryProfiles.reduce((slowest, p) =>
    p.duration > slowest.duration ? p : slowest
  );

  // Group by table
  const queriesByTable: Record<string, { count: number; totalDuration: number }> = {};
  queryProfiles.forEach((p) => {
    if (!queriesByTable[p.table]) {
      queriesByTable[p.table] = { count: 0, totalDuration: 0 };
    }
    queriesByTable[p.table].count++;
    queriesByTable[p.table].totalDuration += p.duration;
  });

  // Calculate averages
  const tableStats: Record<string, { count: number; avgDuration: number }> = {};
  Object.entries(queriesByTable).forEach(([table, stats]) => {
    tableStats[table] = {
      count: stats.count,
      avgDuration: stats.totalDuration / stats.count,
    };
  });

  return {
    totalQueries: queryProfiles.length,
    slowQueries: slowQueries.length,
    averageDuration,
    slowestQuery,
    queriesByTable: tableStats,
  };
}

/**
 * Clear query profiles
 */
export function clearQueryProfiles(): void {
  queryProfiles.length = 0;
}

/**
 * Get optimization recommendations
 */
export function getOptimizationRecommendations(): Array<{
  table: string;
  issue: string;
  recommendation: string;
  severity: 'low' | 'medium' | 'high';
}> {
  const recommendations: Array<{
    table: string;
    issue: string;
    recommendation: string;
    severity: 'low' | 'medium' | 'high';
  }> = [];

  const _stats = getQueryStats();
  const slowQueries = getSlowQueries();

  // Check for tables with many slow queries
  const slowQueriesByTable: Record<string, number> = {};
  slowQueries.forEach((q) => {
    slowQueriesByTable[q.table] = (slowQueriesByTable[q.table] || 0) + 1;
  });

  Object.entries(slowQueriesByTable).forEach(([table, count]) => {
    if (count > 10) {
      recommendations.push({
        table,
        issue: `${count} slow queries detected`,
        recommendation: `Consider adding indexes on frequently filtered columns for ${table}`,
        severity: 'high',
      });
    }
  });

  // Check for queries without indexes
  const queriesWithoutIndexes = slowQueries.filter((q) => q.hasIndex === false);
  if (queriesWithoutIndexes.length > 0) {
    const tables = [...new Set(queriesWithoutIndexes.map((q) => q.table))];
    tables.forEach((table) => {
      recommendations.push({
        table,
        issue: 'Queries without indexes',
        recommendation: `Add indexes on filtered columns for ${table}`,
        severity: 'medium',
      });
    });
  }

  // Check for queries returning many rows
  const largeResultQueries = queryProfiles.filter((q) => (q.rowCount || 0) > 1000);
  if (largeResultQueries.length > 0) {
    const tables = [...new Set(largeResultQueries.map((q) => q.table))];
    tables.forEach((table) => {
      recommendations.push({
        table,
        issue: 'Queries returning large result sets',
        recommendation: `Consider pagination or filtering for ${table}`,
        severity: 'medium',
      });
    });
  }

  return recommendations;
}

