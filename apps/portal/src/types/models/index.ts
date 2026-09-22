/**
 * CamelCase Model Types
 * Clean TypeScript interfaces with camelCase property names
 *
 * These types are used in components and hooks for better developer experience.
 * Use the caseTransformer utility to convert between these and database types.
 *
 * @example
 * import { AcademicYear } from '@/types/models';
 * import { backendApi } from '@/lib/backend-api';
 * import { fromDbFormat } from '@/lib/caseTransformer';
 *
 * const { data } = await backendApi.get<AcademicYear[]>('/academic-years');
 * const years: AcademicYear[] = fromDbFormat(data);
 */

export * from './model-core';
export * from './model-academic';
export * from './model-operations';

export type {
  AcademicYear as AcademicYearModel,
  Term as TermModel,
  School as SchoolModel,
  Tenant as TenantModel,
  Profile as ProfileModel,
  Student as StudentModel,
  ClassSection as ClassSectionModel,
  Course as CourseModel,
  Staff as StaffModel,
} from './model-core';
