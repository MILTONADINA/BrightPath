/**
 * CSV Export hooks for students and staff
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchStudentsForExport,
  fetchStaffForExport,
} from '@/lib/api/students';

export interface StudentExport {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_number: string;
  admission_date: string | null;
  status: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
}

export interface StaffExport {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  employee_number: string;
  hire_date: string | null;
  role: string;
}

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
