/**
 * Permissions and role management utilities
 */

export type AppRole =
  | "platform_admin"
  | "school_admin"
  | "admin"
  | "principal"
  | "teacher"
  | "student"
  | "parent"
  | "finance"
  | "librarian"
  | "exam_officer"
  | "hod";

export type Permission =
  | "view_students"
  | "manage_students"
  | "view_grades"
  | "manage_grades"
  | "view_fees"
  | "manage_fees"
  | "view_attendance"
  | "mark_attendance"
  | "manage_staff"
  | "view_analytics"
  | "manage_timetable"
  | "send_communications"
  | "manage_library"
  | "manage_exams"
  | "manage_system_settings"
  | "request_principal_transfer"
  | "approve_principal_transfer";

const rolePermissions: Record<AppRole, Permission[]> = {
  admin: [
    "view_students",
    "manage_students",
    "view_grades",
    "manage_grades",
    "view_fees",
    "manage_fees",
    "view_attendance",
    "mark_attendance",
    "manage_staff",
    "view_analytics",
    "manage_timetable",
    "send_communications",
    "manage_library",
    "manage_exams",
    "manage_system_settings",
  ],
  principal: [
    "view_students",
    "manage_students",
    "view_grades",
    "view_fees",
    "manage_fees",
    "view_attendance",
    "manage_staff",
    "view_analytics",
    "send_communications",
    "manage_system_settings",
    "request_principal_transfer",
  ],
  teacher: [
    "view_students",
    "view_grades",
    "manage_grades",
    "view_attendance",
    "mark_attendance",
    "send_communications",
    "manage_timetable",
  ],
  student: ["view_grades", "view_fees", "view_attendance"],
  parent: ["view_grades", "view_fees", "view_attendance"],
  finance: ["view_students", "view_fees", "manage_fees", "view_analytics"],
  librarian: ["view_students", "manage_library"],
  exam_officer: ["view_students", "view_grades", "manage_grades", "manage_exams"],
  hod: [
    "view_students",
    "view_grades",
    "manage_grades",
    "view_attendance",
    "mark_attendance",
    "send_communications",
  ],
  school_admin: [
    "view_students",
    "manage_students",
    "view_grades",
    "manage_grades",
    "view_fees",
    "manage_fees",
    "view_attendance",
    "mark_attendance",
    "manage_staff",
    "view_analytics",
    "manage_timetable",
    "send_communications",
    "manage_library",
    "manage_exams",
    "manage_system_settings",
    "approve_principal_transfer",
  ],
  platform_admin: [
    "view_students",
    "manage_students",
    "view_grades",
    "manage_grades",
    "view_fees",
    "manage_fees",
    "view_attendance",
    "mark_attendance",
    "manage_staff",
    "view_analytics",
    "manage_timetable",
    "send_communications",
    "manage_library",
    "manage_exams",
    "manage_system_settings",
    "approve_principal_transfer",
  ],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: AppRole, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) || false;
}

/**
 * Check if any of the user's roles has a specific permission
 */
export function hasAnyPermission(roles: AppRole[], permission: Permission): boolean {
  return roles.some((role) => hasPermission(role, permission));
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: AppRole): Permission[] {
  return rolePermissions[role] || [];
}

/**
 * Check if a role can access a specific route
 */
export function canAccessRoute(role: AppRole, route: string): boolean {
  const routePermissions: Record<string, Permission[]> = {
    "/students": ["view_students"],
    "/grades": ["view_grades"],
    "/fees": ["view_fees"],
    "/attendance": ["view_attendance"],
    "/staff": ["manage_staff"],
    "/analytics": ["view_analytics"],
    "/timetable": ["manage_timetable"],
    "/communication": ["send_communications"],
    "/library": ["manage_library"],
    "/settings": ["manage_system_settings"],
  };

  const required = routePermissions[route];
  if (!required) return true; // Public route

  return required.some((permission) => hasPermission(role, permission));
}