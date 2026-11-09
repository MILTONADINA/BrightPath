/**
 * Typed API Client
 *
 * Generic resource handler that wraps backendApi with automatic
 * camelCase/snake_case conversion.
 *
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * @example
 * import { api } from '@/lib/api';
 *
 * // Fetch with automatic camelCase conversion
 * const { data: years } = await api.academicYears.list();
 * prodConsole.log(years[0].tenantId); // camelCase!
 *
 * // Insert with automatic snake_case conversion
 * await api.academicYears.create({
 *   tenantId: '123',    // camelCase input
 *   name: '2024-2025',
 *   startDate: '2024-01-01',
 *   endDate: '2024-12-31',
 * });
 */

import { backendApi } from './backendApi';
import {
  snakeToCamel,
  camelToSnake,
  type SnakeToCamelObject,
  type CamelToSnakeObject,
} from '@/lib/caseTransformer';
import type {
  AcademicYear,
  Term,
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
} from '@/types/models';
import type { CreateStudentInput, UpdateStudentInput } from './students';

// ============================================================================
// GENERIC API RESPONSE TYPES
// ============================================================================

export interface ApiResponse<T> {
  data: T | null;
  error: Error | null;
}

export interface ApiListResponse<T> {
  data: T[];
  error: Error | null;
  count?: number;
}

// ============================================================================
// RESOURCE BUILDER
// ============================================================================

/**
 * Create a typed resource handler for a backend endpoint.
 */
function createResource<
  TModel extends object,
  TInsert extends Partial<TModel> = Partial<TModel>,
  TUpdate extends Partial<TModel> = Partial<TModel>
>(resourcePath: string) {
  return {
    /**
     * Get all records.
     */
    async list(options?: {
      limit?: number;
      offset?: number;
      orderBy?: keyof TModel;
      ascending?: boolean;
    }): Promise<ApiListResponse<TModel>> {
      try {
        const params: Record<string, unknown> = {};
        if (options?.limit) params.limit = options.limit;
        if (options?.offset) params.offset = options.offset;
        if (options?.orderBy) {
          params.orderBy = String(options.orderBy).replace(
            /[A-Z]/g,
            (l) => `_${l.toLowerCase()}`
          );
          params.ascending = options.ascending ?? true;
        }

        const { data } = await backendApi.get<TModel[] | { data: TModel[] }>(resourcePath, {
          params,
        });
        // Envelope routes (terms, courses) return { data, meta }; plain arrays
        // are still accepted for every other resource.
        const rows = Array.isArray(data) ? data : data.data;
        return {
          data: rows.map((item) => snakeToCamel(item) as TModel),
          error: null,
        };
      } catch (err) {
        return { data: [], error: err as Error };
      }
    },

    /**
     * Get a single record by ID.
     */
    async get(id: string): Promise<ApiResponse<TModel>> {
      try {
        const { data } = await backendApi.get<TModel>(`${resourcePath}/${id}`);
        return { data: snakeToCamel(data) as TModel, error: null };
      } catch (err) {
        return { data: null, error: err as Error };
      }
    },

    /**
     * Create a new record.
     */
    async create(data: TInsert): Promise<ApiResponse<TModel>> {
      try {
        const snakeData = camelToSnake(data);
        const { data: result } = await backendApi.post<TModel>(
          resourcePath,
          snakeData
        );
        return { data: snakeToCamel(result) as TModel, error: null };
      } catch (err) {
        return { data: null, error: err as Error };
      }
    },

    /**
     * Update a record by ID.
     */
    async update(id: string, data: TUpdate): Promise<ApiResponse<TModel>> {
      try {
        const snakeData = camelToSnake(data);
        const { data: result } = await backendApi.patch<TModel>(
          `${resourcePath}/${id}`,
          snakeData
        );
        return { data: snakeToCamel(result) as TModel, error: null };
      } catch (err) {
        return { data: null, error: err as Error };
      }
    },

    /**
     * Delete a record by ID.
     */
    async delete(id: string): Promise<{ error: Error | null }> {
      try {
        await backendApi.delete(`${resourcePath}/${id}`);
        return { error: null };
      } catch (err) {
        return { error: err as Error };
      }
    },

    /**
     * Find records matching a filter.
     */
    async find(
      filters: Partial<TModel>,
      options?: {
        limit?: number;
        orderBy?: keyof TModel;
        ascending?: boolean;
      }
    ): Promise<ApiListResponse<TModel>> {
      try {
        const snakeFilters = camelToSnake(filters) as Record<string, unknown>;
        const params: Record<string, unknown> = { ...snakeFilters };

        if (options?.limit) params.limit = options.limit;
        if (options?.orderBy) {
          params.orderBy = String(options.orderBy).replace(
            /[A-Z]/g,
            (l) => `_${l.toLowerCase()}`
          );
          params.ascending = options.ascending ?? true;
        }

        const { data } = await backendApi.get<TModel[] | { data: TModel[] }>(resourcePath, {
          params,
        });
        const rows = Array.isArray(data) ? data : data.data;
        return {
          data: rows.map((item) => snakeToCamel(item) as TModel),
          error: null,
        };
      } catch (err) {
        return { data: [], error: err as Error };
      }
    },
  };
}

// ============================================================================
// TYPED API INSTANCE
// ============================================================================

export const api = {
  // Core entities — backend controllers are @Controller('academic') (singular):
  // academic.controller (years), academic-terms.controller (terms),
  // academic-courses.controller (courses). Class sections live under the
  // standalone @Controller('classes') (classes.controller).
  academicYears: createResource<AcademicYear>('/academic/years'),
  terms: createResource<Term>('/academic/terms'),

  // Users & Profiles
  profiles: createResource<Profile>('/users/profiles'),

  // Students
  students: createResource<Student, CreateStudentInput, UpdateStudentInput>('/students'),
  classSections: createResource<ClassSection>('/classes'),
  courses: createResource<Course>('/academic/courses'),

  // Academics
  assessments: createResource<Assessment>('/assessments'),
  grades: createResource<Grade>('/grades'),

  // Attendance
  attendanceSessions: createResource<AttendanceSession>('/attendance/sessions'),
  attendanceRecords: createResource<AttendanceRecord>('/attendance/records'),

  // Finance
  invoices: createResource<Invoice>('/finance/invoices'),
  // `api.payments.create()` has no call site. It cannot carry the
  // CreatePaymentDto contract either: createResource constrains TInsert to
  // Partial<TModel>, and `amount` is a read-side number but an @IsExactMoney
  // STRING on the wire. Record payments through
  // `lib/api/financial/payments.ts` (recordPayment), which is typed correctly.
  payments: createResource<Payment>('/finance/payments'),

  // Raw access for custom queries via backendApi
  raw: {
    /**
     * Execute a custom GET request with camelCase conversion.
     */
    async query<T>(
      path: string,
      params?: Record<string, unknown>
    ): Promise<ApiResponse<SnakeToCamelObject<T>>> {
      try {
        const { data } = await backendApi.get<T>(path, { params });
        return { data: snakeToCamel(data) as SnakeToCamelObject<T>, error: null };
      } catch (err) {
        return { data: null, error: err as Error };
      }
    },

    /**
     * Execute a custom GET request for list with camelCase conversion.
     */
    async queryList<T>(
      path: string,
      params?: Record<string, unknown>
    ): Promise<ApiListResponse<SnakeToCamelObject<T>>> {
      try {
        const { data } = await backendApi.get<T[]>(path, { params });
        return {
          data: data.map((item) => snakeToCamel(item) as SnakeToCamelObject<T>),
          error: null,
        };
      } catch (err) {
        return { data: [], error: err as Error };
      }
    },
  },
};

// Export types for external use
export type { SnakeToCamelObject, CamelToSnakeObject };
