/**
 * Enrollments - queries
 */

import { useQuery } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import { useAuth } from "@/contexts/AuthContext";
import type { Enrollment } from "@/lib/api/enrollments";

export interface EnrollmentWithDetails extends Omit<Enrollment, 'class_sections' | 'students'> {
  class_sections: {
    id: string;
    name: string;
    programs: {
      name: string;
      level: string;
    } | null;
  } | null;
  academic_years: {
    name: string;
    is_current: boolean;
  } | null;
  students: {
    admission_number: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
}

/**
 * Get all enrollments for a student
 */
export function useStudentEnrollments(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "student", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await enrollmentsApi.fetchStudentEnrollmentsWithDetails(studentId, profile.tenant_id);
      return data as unknown as EnrollmentWithDetails[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * All enrollments for the caller's tenant (GET /enrollments, tenant-scoped).
 * For admin/overview surfaces — do NOT pass profile.id to the per-student hook,
 * which filters by students.id and returns nothing for an admin's profile id.
 *
 * Walks every server page: the dashboard counts these rows into its
 * Total/Active/Completed/Withdrawn cards, and a single default page (limit 25)
 * made those cards report the page size instead of the tenant's real figures.
 */
export function useAllEnrollments() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "all", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await enrollmentsApi.fetchAllTenantEnrollments();
      return data as unknown as EnrollmentWithDetails[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get all enrollments for a class section
 */
export function useClassEnrollments(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "class", classId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await enrollmentsApi.fetchClassEnrollmentsWithDetails(classId, profile.tenant_id, 'enrolled');
      return data as unknown as EnrollmentWithDetails[];
    },
    enabled: !!classId && !!profile?.tenant_id,
  });
}

/**
 * All-status enrollment history for the academic manager, one server page at a time.
 * Active roster consumers must continue using useClassEnrollments.
 */
export function useClassEnrollmentPage(classId: string, page: number, limit = 25) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "class-history", classId, profile?.tenant_id, page, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return { data: [], meta: { total: 0, page, limit, hasMore: false } };
      }
      return enrollmentsApi.fetchEnrollmentPage({ classSectionId: classId, page, limit });
    },
    enabled: !!classId && !!profile?.tenant_id,
  });
}

/**
 * Get enrollment statistics for a class section
 */
export function useClassEnrollmentStats(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollment_stats", classId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { enrolled: 0, capacity: 0, available: 0, percentFull: 0 };
      return enrollmentsApi.fetchClassEnrollmentStats(classId, profile.tenant_id);
    },
    enabled: !!classId && !!profile?.tenant_id,
  });
}
