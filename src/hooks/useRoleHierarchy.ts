/**
 * Role Hierarchy Hook
 * Provides level-based role checking and inheritance
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type RoleLevel = {
  role: string;
  role_level: number;
  display_name: string;
  description: string | null;
};

export function useRoleHierarchy() {
  const { user, profile } = useAuth();

  // Get role hierarchy definitions
  const { data: roleHierarchy } = useQuery({
    queryKey: ["role-hierarchy"],
    queryFn: async () => {
      // @ts-expect-error - New table not in types yet
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("role_hierarchy")
        .select("*")
        .order("role_level", { ascending: false });

      if (error) throw error;
      return data as RoleLevel[];
    },
    staleTime: 600000, // 10 minutes
  });

  // Get user's maximum role level
  const { data: userMaxLevel, isLoading: isLoadingLevel } = useQuery({
    queryKey: ["user-max-role-level", user?.id, profile?.school_id],
    queryFn: async () => {
      if (!user?.id || !profile?.school_id) return 0;

      // @ts-expect-error - New function not in types yet
      const { data, error } = await supabase.rpc("get_user_role_level", {
        _user_id: user.id,
        _school_id: profile.school_id,
      });

      if (error) throw error;
      return data as number;
    },
    enabled: !!user?.id && !!profile?.school_id,
    staleTime: 300000, // 5 minutes
  });

  // Get user's roles with their levels
  const { data: userRoles } = useQuery({
    queryKey: ["user-roles-with-levels", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("user_roles")
        .select(`
          role,
          school_id,
          tenant_id,
          department_id
        `)
        .eq("user_id", user.id);

      if (error) throw error;
      return data as Array<{ role: string; school_id: string; tenant_id: string; department_id?: string }>;
    },
    enabled: !!user?.id,
    staleTime: 300000,
  });

  /**
   * Check if user has minimum role level
   */
  const hasMinLevel = (minLevel: number): boolean => {
    return (userMaxLevel || 0) >= minLevel;
  };

  /**
   * Check if user has specific role
   */
  const hasRole = (role: string): boolean => {
    return userRoles?.some((r: any) => r.role === role) || false;
  };

  /**
   * Get HOD departments
   */
  const getHODDepartments = (): string[] => {
    return userRoles?.filter((r: any) => r.role === 'hod').map((r: any) => r.department_id).filter(Boolean) || [];
  };

  /**
   * Check if user is HOD of any department
   */
  const isHOD = (): boolean => {
    return userRoles?.some((r: any) => r.role === 'hod') || false;
  };

  /**
   * Check if user is HOD of specific department
   */
  const isHODOfDepartment = (departmentId: string): boolean => {
    return (
      userRoles?.some(
        (r: any) => r.role === 'hod' && r.department_id === departmentId
      ) || false
    );
  };

  /**
   * Get required level for a role name
   */
  const getRoleLevel = (roleName: string): number => {
    return roleHierarchy?.find((r) => r.role === roleName)?.role_level || 0;
  };

  /**
   * Check if user can perform admin actions (level 80+)
   */
  const canAdminister = (): boolean => {
    return hasMinLevel(80);
  };

  /**
   * Check if user can verify grades (level 60+)
   */
  const canVerifyGrades = (): boolean => {
    return hasMinLevel(60);
  };

  /**
   * Check if user can release grades (level 70+)
   */
  const canReleaseGrades = (): boolean => {
    return hasMinLevel(70);
  };

  return {
    roleHierarchy,
    userMaxLevel: userMaxLevel || 0,
    userRoles: userRoles || [],
    isLoading: isLoadingLevel,
    hasMinLevel,
    hasRole,
    getHODDepartments,
    isHOD,
    isHODOfDepartment,
    getRoleLevel,
    canAdminister,
    canVerifyGrades,
    canReleaseGrades,
  };
}
