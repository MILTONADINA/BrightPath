/**
 * Typed API Client
 * Wrapper around Supabase that automatically converts between
 * snake_case (database) and camelCase (TypeScript)
 *
 * @example
 * import { api } from '@/lib/api';
 *
 * // Fetch with automatic camelCase conversion
 * const years = await api.academicYears.list();
 * console.log(years[0].tenantId); // camelCase!
 *
 * // Insert with automatic snake_case conversion
 * await api.academicYears.create({
 *   tenantId: '123',    // camelCase input
 *   name: '2024-2025',
 *   startDate: '2024-01-01',
 *   endDate: '2024-12-31',
 * });
 */

import { supabase } from "@/integrations/supabase/client";
import {
  snakeToCamel,
  camelToSnake,
  type SnakeToCamelObject,
  type CamelToSnakeObject,
} from "@/lib/caseTransformer";
import type {
  AcademicYear,
  Term,
  School,
  Student,
  ClassSection,
  Course,
  Profile,
  Invoice,
  Payment,
  Assessment,
  Grade,
  AttendanceSession,
  AttendanceRecord,
} from "@/types/models";

// ============================================
// Generic API Response Types
// ============================================

export interface ApiResponse<T> {
  data: T | null;
  error: Error | null;
}

export interface ApiListResponse<T> {
  data: T[];
  error: Error | null;
  count?: number;
}

// ============================================
// Generic Query Builder
// ============================================

/**
 * Execute a Supabase query and convert the result to camelCase
 */
async function executeQuery<TDb, TCamel = SnakeToCamelObject<TDb>>(
  query: PromiseLike<{ data: TDb | null; error: Error | null }>
): Promise<ApiResponse<TCamel>> {
  const { data, error } = await query;
  return {
    data: data ? (snakeToCamel(data) as TCamel) : null,
    error,
  };
}

/**
 * Execute a Supabase query that returns an array and convert to camelCase
 */
async function executeListQuery<TDb, TCamel = SnakeToCamelObject<TDb>>(
  query: PromiseLike<{
    data: TDb[] | null;
    error: Error | null;
    count?: number | null;
  }>
): Promise<ApiListResponse<TCamel>> {
  const { data, error, count } = await query;
  return {
    data: data ? (snakeToCamel(data) as TCamel[]) : [],
    error,
    count: count ?? undefined,
  };
}

// ============================================
// Resource Builders
// ============================================

/**
 * Create a typed resource handler for a database table
 */
function createResource<
  TModel extends Record<string, unknown>,
  TInsert extends Partial<TModel> = Partial<TModel>,
  TUpdate extends Partial<TModel> = Partial<TModel>
>(tableName: string) {
  return {
    /**
     * Get all records
     */
    async list(options?: {
      limit?: number;
      offset?: number;
      orderBy?: keyof TModel;
      ascending?: boolean;
    }): Promise<ApiListResponse<TModel>> {
      let query = supabase.from(tableName).select("*", { count: "exact" });

      if (options?.limit) {
        query = query.limit(options.limit);
      }
      if (options?.offset) {
        query = query.range(
          options.offset,
          options.offset + (options.limit || 10) - 1
        );
      }
      if (options?.orderBy) {
        const snakeKey = options.orderBy
          .toString()
          .replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
        query = query.order(snakeKey, { ascending: options.ascending ?? true });
      }

      return executeListQuery(query);
    },

    /**
     * Get a single record by ID
     */
    async get(id: string): Promise<ApiResponse<TModel>> {
      return executeQuery(
        supabase.from(tableName).select("*").eq("id", id).single()
      );
    },

    /**
     * Create a new record
     */
    async create(data: TInsert): Promise<ApiResponse<TModel>> {
      const snakeData = camelToSnake(data);
      return executeQuery(
        supabase
          .from(tableName)
          .insert(snakeData as Record<string, unknown>)
          .select()
          .single()
      );
    },

    /**
     * Update a record by ID
     */
    async update(id: string, data: TUpdate): Promise<ApiResponse<TModel>> {
      const snakeData = camelToSnake(data);
      return executeQuery(
        supabase
          .from(tableName)
          .update(snakeData as Record<string, unknown>)
          .eq("id", id)
          .select()
          .single()
      );
    },

    /**
     * Delete a record by ID
     */
    async delete(id: string): Promise<{ error: Error | null }> {
      const { error } = await supabase.from(tableName).delete().eq("id", id);
      return { error };
    },

    /**
     * Find records matching a filter
     */
    async find(
      filters: Partial<TModel>,
      options?: { limit?: number; orderBy?: keyof TModel; ascending?: boolean }
    ): Promise<ApiListResponse<TModel>> {
      let query = supabase.from(tableName).select("*");

      // Apply filters
      const snakeFilters = camelToSnake(filters) as Record<string, unknown>;
      for (const [key, value] of Object.entries(snakeFilters)) {
        if (value !== undefined) {
          query = query.eq(key, value);
        }
      }

      if (options?.limit) {
        query = query.limit(options.limit);
      }
      if (options?.orderBy) {
        const snakeKey = options.orderBy
          .toString()
          .replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
        query = query.order(snakeKey, { ascending: options.ascending ?? true });
      }

      return executeListQuery(query);
    },
  };
}

// ============================================
// Typed API Instance
// ============================================

export const api = {
  // Core entities
  academicYears: createResource<AcademicYear>("academic_years"),
  terms: createResource<Term>("terms"),
  schools: createResource<School>("schools"),

  // Users & Profiles
  profiles: createResource<Profile>("profiles"),

  // Students
  students: createResource<Student>("students"),
  classSections: createResource<ClassSection>("class_sections"),
  courses: createResource<Course>("courses"),

  // Academics
  assessments: createResource<Assessment>("assessments"),
  grades: createResource<Grade>("grades"),

  // Attendance
  attendanceSessions: createResource<AttendanceSession>("attendance_sessions"),
  attendanceRecords: createResource<AttendanceRecord>("attendance_records"),

  // Finance
  invoices: createResource<Invoice>("invoices"),
  payments: createResource<Payment>("payments"),

  // Raw access for custom queries
  raw: {
    /**
     * Execute a custom query with camelCase conversion
     */
    async query<T>(
      queryFn: (
        client: typeof supabase
      ) => PromiseLike<{ data: T | null; error: Error | null }>
    ): Promise<ApiResponse<SnakeToCamelObject<T>>> {
      return executeQuery(queryFn(supabase));
    },

    /**
     * Execute a custom list query with camelCase conversion
     */
    async queryList<T>(
      queryFn: (
        client: typeof supabase
      ) => PromiseLike<{ data: T[] | null; error: Error | null }>
    ): Promise<ApiListResponse<SnakeToCamelObject<T>>> {
      return executeListQuery(queryFn(supabase));
    },
  },
};

// Export types for external use
export type { SnakeToCamelObject, CamelToSnakeObject };
