/**
 * Visibility helper for role-based UI rendering
 * Implements "hide, don't show" principle from audit
 * 
 * NOTE: These functions accept roles as a separate string[] parameter,
 * because roles are stored separately from the profile object in AuthContext.
 * Components should pass `useAuth().roles.map(r => r.role)` as the roles param.
 */

/**
 * The profile fields visibility decisions read. Structural, so both the auth
 * context profile and a database profile row satisfy it.
 */
export interface VisibilityProfile {
  tenant_id?: string | null;
  school_id?: string | null;
}

/**
 * Check if user has school context (can access school-scoped features)
 * Owner and Platform Admin operate at org/platform level and should NOT see school CRUD
 */
export function hasSchoolContext(
  profile: VisibilityProfile | null | undefined,
  roles: string[] = []
): boolean {
  if (!profile) return false;
  
  // Must have school_id to access school-scoped features
  if (!profile.school_id) return false;
  
  // Owner and Platform Admin should NEVER see school-scoped UI
  // even if they somehow have a school_id (data integrity issue)
  if (roles.includes('owner') || roles.includes('platform_admin')) {
    return false;
  }
  
  return true;
}

/**
 * Check if user can access tenant-level features (not school-specific)
 * Owner, Platform Admin, and regular admins can access
 */
export function hasTenantContext(profile: VisibilityProfile | null | undefined): boolean {
  if (!profile) return false;
  return !!profile.tenant_id;
}

/**
 * Check if user operates at organization level (multi-tenant operations)
 */
export function hasOrganizationContext(
  _profile: VisibilityProfile | null | undefined,
  roles: string[] = []
): boolean {
  return roles.includes('owner') || roles.includes('org_admin');
}

/**
 * Check if user operates at platform level (cross-organization)
 */
export function hasPlatformContext(
  _profile: VisibilityProfile | null | undefined,
  roles: string[] = []
): boolean {
  return roles.includes('platform_admin') || roles.includes('vendor');
}

/**
 * Get appropriate redirect path based on user context
 */
export function getDefaultRedirectPath(
  profile: VisibilityProfile | null | undefined,
  roles: string[] = []
): string {
  if (!profile) return '/auth';
  
  // Platform-level users
  if (roles.includes('platform_admin')) return '/platform-admin/dashboard';
  if (roles.includes('vendor')) return '/vendor/dashboard';
  
  // Organization-level users
  if (roles.includes('owner')) return '/owner/dashboard';
  if (roles.includes('org_admin')) return '/org/dashboard';
  
  // School-level users (need school_id)
  if (!profile.school_id) {
    return '/setup-required';
  }
  
  if (roles.includes('principal')) return '/principal/dashboard';
  if (roles.includes('admin')) return '/admin/dashboard';
  if (roles.includes('teacher')) return '/teacher/home';
  if (roles.includes('hod')) return '/hod/dashboard';
  if (roles.includes('dean')) return '/university/dean/dashboard';
  if (roles.includes('finance') || roles.includes('bursar')) return '/finance/dashboard';
  if (roles.includes('parent')) return '/parent/home';
  if (roles.includes('student')) return '/student/home';
  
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
export function getVisibilityFlags(
  profile: VisibilityProfile | null | undefined,
  roles: string[] = []
): VisibilityFlags {
  const hasSchool = hasSchoolContext(profile, roles);
  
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
