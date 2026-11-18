/**
 * CSV Export hooks for students and staff
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchStudentsForExport,
  fetchStaffForExport,
} from '@/lib/api/students';
import type { StudentExport, StaffExport } from '@/lib/api/students/exports';

export type { StudentExport, StaffExport } from '@/lib/api/students/exports';

export function useExportStudents(schoolId: string | undefined, enabled = true) {
  return useQuery<StudentExport[]>({
    queryKey: ['export-students', schoolId],
    queryFn: async (): Promise<StudentExport[]> => {
      if (!schoolId) return [];
      return fetchStudentsForExport(schoolId);
    },
    enabled: !!schoolId && enabled,
  });
}

export function useExportStaff(schoolId: string | undefined, enabled = true) {
  return useQuery<StaffExport[]>({
    queryKey: ['export-staff', schoolId],
    queryFn: async (): Promise<StaffExport[]> => {
      if (!schoolId) return [];
      return fetchStaffForExport(schoolId);
    },
    enabled: !!schoolId && enabled,
  });
}
