/**
 * Visibility helper for role-based UI rendering
 * Implements "hide, don't show" principle from audit
 */

import { Profile } from "@/types/common";

export interface UserProfile extends Profile {
  roles?: string[];
}

/**
 * Check if user has school context (can access school-scoped features)
 * Owner and Platform Admin operate at org/platform level and should NOT see school CRUD
 */
export function hasSchoolContext(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  
  // Must have school_id to access school-scoped features
  if (!profile.school_id) return false;
  
  // Owner and Platform Admin should NEVER see school-scoped UI
  // even if they somehow have a school_id (data integrity issue)
  const roles = profile.roles || [];
  if (roles.includes('owner') || roles.includes('platform_admin')) {
    return false;
  }
  
  return true;
}

/**
 * Check if user can access tenant-level features (not school-specific)
 * Owner, Platform Admin, and regular admins can access
 */
export function hasTenantContext(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  return !!profile.tenant_id;
}

/**
 * Check if user operates at organization level (multi-tenant operations)
 */
export function hasOrganizationContext(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  const roles = profile.roles || [];
  return roles.includes('owner') || roles.includes('org_admin');
}

/**
 * Check if user operates at platform level (cross-organization)
 */
export function hasPlatformContext(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  const roles = profile.roles || [];
  return roles.includes('platform_admin') || roles.includes('vendor');
}

/**
 * Get appropriate redirect path based on user context
 */
export function getDefaultRedirectPath(profile: UserProfile | null | undefined): string {
  if (!profile) return '/auth';
  
  const roles = profile.roles || [];
  
  // Platform-level users
  if (roles.includes('platform_admin')) return '/platform/dashboard';
  if (roles.includes('vendor')) return '/platform/subscriptions';
  
  // Organization-level users
  if (roles.includes('owner')) return '/owner/console';
  if (roles.includes('org_admin')) return '/organization/schools';
  
  // School-level users (need school_id)
  if (!profile.school_id) {
    return '/setup-incomplete'; // No school assigned
  }
  
  if (roles.includes('principal')) return '/principal/dashboard';
  if (roles.includes('admin')) return '/admin/dashboard';
  if (roles.includes('teacher')) return '/teacher/dashboard';
  if (roles.includes('hod')) return '/hod/dashboard';
  if (roles.includes('dean')) return '/dean/dashboard';
  if (roles.includes('parent')) return '/parent/dashboard';
  if (roles.includes('student')) return '/student/dashboard';
  
  // Default fallback
  return '/';
}

/**
 * Feature visibility flags based on role and context
 */
export interface VisibilityFlags {
  canAddStaff: boolean;
  canImportStaff: boolean;
  canAddStudents: boolean;
  canImportStudents: boolean;
  canManageDepartments: boolean;
  canManageClasses: boolean;
  canManageAttendance: boolean;
  canManageGrades: boolean;
  canManageInvoices: boolean;
  canManageAcademicStructure: boolean;
  canViewOrgSettings: boolean;
  canViewPlatformSettings: boolean;
}

/**
 * Get visibility flags for current user
 */
export function getVisibilityFlags(profile: UserProfile | null | undefined): VisibilityFlags {
  const hasSchool = hasSchoolContext(profile);
  const roles = profile?.roles || [];
  
  // School-scoped features require school context
  const isSchoolAdmin = hasSchool && (
    roles.includes('principal') || 
    roles.includes('admin')
  );
  
  const isSchoolStaff = hasSchool && (
    isSchoolAdmin ||
    roles.includes('teacher') ||
    roles.includes('hod') ||
    roles.includes('dean')
  );
  
  return {
    // Staff management
    canAddStaff: isSchoolAdmin,
    canImportStaff: isSchoolAdmin,
    
    // Student management
    canAddStudents: isSchoolAdmin,
    canImportStudents: isSchoolAdmin,
    
    // Academic structure
    canManageDepartments: isSchoolAdmin,
    canManageClasses: isSchoolAdmin,
    canManageAcademicStructure: isSchoolAdmin,
    
    // Operations
    canManageAttendance: isSchoolStaff,
    canManageGrades: isSchoolStaff,
    canManageInvoices: isSchoolAdmin,
    
    // Organization/Platform settings
    canViewOrgSettings: roles.includes('owner') || roles.includes('org_admin'),
    canViewPlatformSettings: roles.includes('platform_admin'),
  };
}
