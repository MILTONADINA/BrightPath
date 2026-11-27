/** Capability-oriented helpers derived from the caller's concrete role rows. */

import { useQuery } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { UserRole } from "@/lib/api/staff";

export function useRoleHierarchy() {
  const { user } = useAuth();

  // Get user's roles with their levels
  const { data: userRoles, isLoading } = useQuery({
    queryKey: ["user-roles-with-levels", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      return staffApi.fetchUserRoles(user.id);
    },
    enabled: !!user?.id,
    staleTime: 300000,
  });

  /**
   * Check if user has specific role
   */
  const hasRole = (role: string): boolean => {
    return userRoles?.some((r) => r.role === role) || false;
  };

  /**
   * Check if user is HOD of any department
   */
  const isHOD = (): boolean => {
    return userRoles?.some((r) => r.is_hod) || false;
  };

  /**
   * Check if user is HOD of specific department
   */
  const isHODOfDepartment = (departmentId: string): boolean => {
    return (
      userRoles?.some(
        (r) => r.is_hod && r.department_id === departmentId
      ) || false
    );
  };

  /** Capability helpers use explicit route roles. A hierarchy level is only a
   * ranking and must never widen authorization (INV-AUTHZ-001). */
  const canAdminister = (): boolean => {
    return ['admin', 'school_admin', 'principal'].some(hasRole);
  };

  /** May verify at either HOD or exam-officer workflow stage. */
  const canVerifyGrades = (): boolean => {
    return ['hod', 'exam_officer', 'admin', 'school_admin', 'principal'].some(hasRole);
  };

  /** Mirrors the release route's ADMIN / PRINCIPAL policy. */
  const canReleaseGrades = (): boolean => {
    return ['admin', 'school_admin', 'principal'].some(hasRole);
  };

  return {
    userRoles: userRoles || [],
    isLoading,
    hasRole,
    isHOD,
    isHODOfDepartment,
    canAdminister,
    canVerifyGrades,
    canReleaseGrades,
  };
}
