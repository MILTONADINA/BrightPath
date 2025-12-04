/**
 * Database Query Abstraction Layer
 *
 * Purpose: Reduce vendor lock-in by abstracting Supabase-specific queries
 * This layer can be swapped out for a different database client if needed
 *
 * Benefits:
 * - Centralized query logic
 * - Easier migration path
 * - Consistent error handling
 * - Query optimization in one place
 */

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type TableName = keyof Database['public']['Tables'];
type TableRow<T extends TableName> = Database['public']['Tables'][T]['Row'];
type TableInsert<T extends TableName> = Database['public']['Tables'][T]['Insert'];
type TableUpdate<T extends TableName> = Database['public']['Tables'][T]['Update'];

export interface QueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: { column: string; ascending?: boolean };
  filters?: Array<{ column: string; operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'ilike' | 'in' | 'is'; value: unknown }>;
  select?: string;
  count?: 'exact' | 'planned' | 'estimated';
}

export interface QueryResult<T> {
  data: T[] | null;
  error: Error | null;
  count?: number | null;
}

/**
 * Generic query builder that abstracts Supabase queries
 */
export class DatabaseQuery<T extends TableName> {
  private tableName: T;
  private query = supabase.from(this.tableName as string);

  constructor(tableName: T) {
    this.tableName = tableName;
    this.query = supabase.from(tableName as string);
  }

  /**
   * Apply filters to query
   */
  private applyFilters(filters?: QueryOptions['filters']) {
    if (!filters) return this;

    filters.forEach((filter) => {
      switch (filter.operator) {
        case 'eq':
          this.query = this.query.eq(filter.column, filter.value);
          break;
        case 'neq':
          this.query = this.query.neq(filter.column, filter.value);
          break;
        case 'gt':
          this.query = this.query.gt(filter.column, filter.value);
          break;
        case 'gte':
          this.query = this.query.gte(filter.column, filter.value);
          break;
        case 'lt':
          this.query = this.query.lt(filter.column, filter.value);
          break;
        case 'lte':
          this.query = this.query.lte(filter.column, filter.value);
          break;
        case 'like':
          this.query = this.query.like(filter.column, filter.value as string);
          break;
        case 'ilike':
          this.query = this.query.ilike(filter.column, filter.value as string);
          break;
        case 'in':
          this.query = this.query.in(filter.column, filter.value as unknown[]);
          break;
        case 'is':
          this.query = this.query.is(filter.column, filter.value);
          break;
      }
    });

    return this;
  }

  /**
   * Execute select query
   */
  async select(options?: QueryOptions): Promise<QueryResult<TableRow<T>>> {
    try {
      let query = this.query.select(options?.select || '*');

      // Apply filters
      if (options?.filters) {
        this.applyFilters(options.filters);
        query = this.query.select(options.select || '*');
      }

      // Apply ordering
      if (options?.orderBy) {
        query = query.order(options.orderBy.column, {
          ascending: options.orderBy.ascending ?? true,
        });
      }

      // Apply pagination
      if (options?.limit) {
        query = query.limit(options.limit);
      }
      if (options?.offset) {
        query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
      }

      // Apply count
      if (options?.count) {
        query = query.select('*', { count: options.count, head: true });
      }

      const { data, error, count } = await query;

      if (error) {
        return {
          data: null,
          error: new Error(error.message),
          count: count ?? undefined,
        };
      }

      return {
        data: data as TableRow<T>[],
        error: null,
        count: count ?? undefined,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error'),
        count: undefined,
      };
    }
  }

  /**
   * Execute insert query
   */
  async insert(rows: TableInsert<T> | TableInsert<T>[]): Promise<QueryResult<TableRow<T>>> {
    try {
      const { data, error } = await this.query.insert(rows as never).select();

      if (error) {
        return {
          data: null,
          error: new Error(error.message),
        };
      }

      return {
        data: data as TableRow<T>[],
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Execute update query
   */
  async update(
    values: TableUpdate<T>,
    options?: { filters?: QueryOptions['filters'] }
  ): Promise<QueryResult<TableRow<T>>> {
    try {
      let query = this.query.update(values as never);

      // Apply filters
      if (options?.filters) {
        this.applyFilters(options.filters);
        query = this.query.update(values as never);
      }

      const { data, error } = await query.select();

      if (error) {
        return {
          data: null,
          error: new Error(error.message),
        };
      }

      return {
        data: data as TableRow<T>[],
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Execute delete query
   */
  async delete(options?: { filters?: QueryOptions['filters'] }): Promise<QueryResult<TableRow<T>>> {
    try {
      let query = this.query.delete();

      // Apply filters
      if (options?.filters) {
        this.applyFilters(options.filters);
        query = this.query.delete();
      }

      const { data, error } = await query.select();

      if (error) {
        return {
          data: null,
          error: new Error(error.message),
        };
      }

      return {
        data: data as TableRow<T>[],
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }
}

/**
 * Factory function to create a query builder for a table
 */
export function queryTable<T extends TableName>(tableName: T): DatabaseQuery<T> {
  return new DatabaseQuery(tableName);
}

/**
 * Helper to add tenant_id filter automatically
 */
export function withTenantFilter<T extends TableName>(
  query: DatabaseQuery<T>,
  tenantId: string
): DatabaseQuery<T> {
  // This would modify the query to add tenant_id filter
  // For now, it's a placeholder - actual implementation would need
  // to modify the internal query builder
  return query;
}

/**
 * Example usage:
 *
 * ```typescript
 * // Instead of:
 * const { data } = await supabase
 *   .from('students')
 *   .select('*')
 *   .eq('tenant_id', tenantId)
 *   .limit(10);
 *
 * // Use:
 * const result = await queryTable('students')
 *   .select({
 *     filters: [{ column: 'tenant_id', operator: 'eq', value: tenantId }],
 *     limit: 10,
 *   });
 *
 * if (result.error) {
 *   // Handle error
 * }
 *
 * const students = result.data;
 * ```
 */

