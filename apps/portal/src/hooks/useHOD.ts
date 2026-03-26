/**
 * HOD (Head of Department) Hooks
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchDepartmentStaff,
  fetchDepartmentCourses,
  fetchDepartmentGrades,
  fetchDepartmentDelegations,
  type DepartmentStaff,
  type DepartmentCourse,
  type DepartmentDelegation,
} from '@/lib/api/hod';

export type { DepartmentStaff, DepartmentCourse, DepartmentDelegation };

// Re-export useHODDepartment from separate file for backwards compatibility
export { useHODDepartment } from './useHODDepartment';

export function useDepartmentStaff(departmentId: string | undefined) {
  return useQuery({
    queryKey: ['department-staff', departmentId],
    queryFn: () => fetchDepartmentStaff(departmentId!),
    enabled: !!departmentId,
  });
}

export function useDepartmentCourses(departmentId: string | undefined) {
  return useQuery({
    queryKey: ['department-courses', departmentId],
    queryFn: () => fetchDepartmentCourses(departmentId!),
    enabled: !!departmentId,
  });
}

export function useDepartmentGrades(departmentId: string | undefined) {
  return useQuery({
    queryKey: ['department-grades', departmentId],
    queryFn: () => fetchDepartmentGrades(departmentId!),
    enabled: !!departmentId,
  });
}

export function useDepartmentDelegations(departmentId: string | undefined) {
  return useQuery({
    queryKey: ['department-delegations', departmentId],
    queryFn: () => fetchDepartmentDelegations(departmentId!),
    enabled: !!departmentId,
  });
}
