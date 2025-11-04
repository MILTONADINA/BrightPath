import { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";

// Role hierarchy for permission checks
export const ROLE_HIERARCHY = {
  vendor: 11,  // Highest: Controls all tenants
  owner: 10,   // Tenant owner
  admin: 9,
  principal: 8,
  exam_officer: 7,
  hod: 7,      // Same level as exam_officer (department head)
  finance: 6,
  teacher: 5,
  parent: 3,
  student: 2,
};

// Feature permissions map
export const FEATURE_PERMISSIONS = {
  // Vendor Management
  manage_all_tenants: ["vendor"],
  approve_principal_transfers: ["vendor"],
  view_all_tenant_requests: ["vendor"],

  // Tenant Management
  manage_tenants: ["owner"],
  view_tenant_settings: ["owner", "admin"],
  request_principal_transfer: ["admin"],

  // School Management
  manage_schools: ["owner", "admin", "principal"],
  view_schools: ["owner", "admin", "principal", "teacher", "finance", "exam_officer"],

  // Academic Setup
  manage_academic_years: ["admin", "principal"],
  manage_programs: ["admin", "principal"],
  manage_class_sections: ["admin", "principal"],
  manage_courses: ["admin", "principal", "teacher"],
  manage_terms: ["admin", "principal"],
  view_academic_setup: ["admin", "principal", "teacher", "exam_officer"],

  // Students
  manage_students: ["admin", "principal"],
  view_students: ["admin", "principal", "teacher", "exam_officer", "finance"],
  view_own_student_data: ["student", "parent"],

  // Staff & Departments
  manage_staff: ["admin", "principal"],
  manage_departments: ["admin", "principal"],
  manage_teacher_assignments: ["admin", "principal"],
  view_staff: ["admin", "principal", "teacher", "hod"],
  manage_department_data: ["hod"], // HOD manages their department's data quality

  // Attendance
  mark_attendance: ["teacher", "admin"],
  view_attendance: ["teacher", "admin", "principal"],
  view_own_attendance: ["student", "parent"],

  // Timetable
  manage_timetable: ["admin", "principal"],
  view_timetable: ["admin", "principal", "teacher", "student"],

  // Grades & Assessments (Multi-layer verification)
  create_assessments: ["teacher", "exam_officer", "admin"],
  manage_assessments: ["exam_officer", "admin"],
  enter_grades: ["teacher", "exam_officer", "admin"],
  verify_grades_hod: ["hod"],  // HOD verifies department grades
  verify_grades_exam: ["exam_officer"],  // Exam Officer verifies completeness
  release_grades: ["principal"],  // Principal releases grades to students/parents
  view_grades: ["teacher", "exam_officer", "admin", "hod", "principal"],
  view_own_grades: ["student", "parent"],

  // Fee Management
  manage_fee_profiles: ["finance", "admin"],
  create_invoices: ["finance", "admin"],
  record_payments: ["finance", "admin"],
  view_financial_data: ["finance", "admin", "principal"],
  view_own_fees: ["student", "parent"],

  // Communications
  send_communications: ["admin", "principal", "teacher"],
  manage_templates: ["admin"],
  view_communications: ["admin", "principal", "teacher", "student", "parent"],

  // Analytics
  view_analytics: ["admin", "principal", "exam_officer", "finance"],
  view_limited_analytics: ["teacher"],

  // Settings
  manage_system_settings: ["admin", "owner"],
  manage_notification_settings: ["admin"],
  view_settings: ["admin", "principal", "teacher"],
};

// Hook to check permissions
export function usePermission(permission: keyof typeof FEATURE_PERMISSIONS): boolean {
  const { roles } = useAuth();
  const allowedRoles = FEATURE_PERMISSIONS[permission] || [];
  return roles.some(r => allowedRoles.includes(r.role));
}

// Hook to check multiple permissions (OR logic)
export function useAnyPermission(permissions: (keyof typeof FEATURE_PERMISSIONS)[]): boolean {
  const { roles } = useAuth();
  return permissions.some(permission => {
    const allowedRoles = FEATURE_PERMISSIONS[permission] || [];
    return roles.some(r => allowedRoles.includes(r.role));
  });
}

// Hook to check multiple permissions (AND logic)
export function useAllPermissions(permissions: (keyof typeof FEATURE_PERMISSIONS)[]): boolean {
  const { roles } = useAuth();
  return permissions.every(permission => {
    const allowedRoles = FEATURE_PERMISSIONS[permission] || [];
    return roles.some(r => allowedRoles.includes(r.role));
  });
}

// Component to conditionally render based on permission
interface ProtectedFeatureProps {
  permission: keyof typeof FEATURE_PERMISSIONS;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * ProtectedFeature Component
 *
 * @deprecated This component is deprecated. Use `FeatureGate` from `@/components/ui/FeatureGate` instead.
 *
 * This component only checks role permissions, not subscription plans. Migration path:
 *
 * Old:
 * <ProtectedFeature permission="manage_students">
 *   <StudentList />
 * </ProtectedFeature>
 *
 * New:
 * <FeatureGate permission="manage_students" fallback={null}>
 *   <StudentList />
 * </FeatureGate>
 *
 * @deprecated Use FeatureGate from @/components/ui/FeatureGate instead
 */
export function ProtectedFeature({ permission, children, fallback = null }: ProtectedFeatureProps) {
  const hasPermission = usePermission(permission);
  return hasPermission ? <>{children}</> : <>{fallback}</>;
}

// Component to check role hierarchy
interface RoleGateProps {
  minimumRole: keyof typeof ROLE_HIERARCHY;
  children: ReactNode;
  fallback?: ReactNode;
}

export function RoleGate({ minimumRole, children, fallback = null }: RoleGateProps) {
  const { roles } = useAuth();
  const minimumLevel = ROLE_HIERARCHY[minimumRole];
  const hasAccess = roles.some(r => {
    const userLevel = ROLE_HIERARCHY[r.role as keyof typeof ROLE_HIERARCHY];
    return userLevel !== undefined && userLevel >= minimumLevel;
  });

  return hasAccess ? <>{children}</> : <>{fallback}</>;
}
