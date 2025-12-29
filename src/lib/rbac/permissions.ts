/**
 * Permission Definitions for BrightPath RBAC System
 * 
 * Format: resource.action
 * Actions: view, create, update, delete, manage (all actions)
 */

export const PERMISSIONS = {
    // Student Management
    STUDENTS_VIEW: 'students.view',
    STUDENTS_CREATE: 'students.create',
    STUDENTS_UPDATE: 'students.update',
    STUDENTS_DELETE: 'students.delete',
    STUDENTS_MANAGE: 'students.manage',

    // Grades & Assessments
    GRADES_VIEW: 'grades.view',
    GRADES_CREATE: 'grades.create',
    GRADES_UPDATE: 'grades.update',
    GRADES_DELETE: 'grades.delete',
    GRADES_MANAGE: 'grades.manage',

    // Attendance
    ATTENDANCE_VIEW: 'attendance.view',
    ATTENDANCE_CREATE: 'attendance.create',
    ATTENDANCE_UPDATE: 'attendance.update',
    ATTENDANCE_DELETE: 'attendance.delete',

    // Financial Management
    FEES_VIEW: 'fees.view',
    FEES_CREATE: 'fees.create',
    FEES_UPDATE: 'fees.update',
    FEES_DELETE: 'fees.delete',
    FEES_MANAGE: 'fees.manage',

    PAYMENTS_VIEW: 'payments.view',
    PAYMENTS_CREATE: 'payments.create',
    PAYMENTS_UPDATE: 'payments.update',
    PAYMENTS_MANAGE: 'payments.manage',

    // Staff Management
    STAFF_VIEW: 'staff.view',
    STAFF_CREATE: 'staff.create',
    STAFF_UPDATE: 'staff.update',
    STAFF_DELETE: 'staff.delete',
    STAFF_MANAGE: 'staff.manage',

    // User Management
    USERS_VIEW: 'users.view',
    USERS_CREATE: 'users.create',
    USERS_UPDATE: 'users.update',
    USERS_DELETE: 'users.delete',
    USERS_MANAGE: 'users.manage',

    // Communication
    MESSAGES_VIEW: 'messages.view',
    MESSAGES_CREATE: 'messages.create',

    ANNOUNCEMENTS_VIEW: 'announcements.view',
    ANNOUNCEMENTS_CREATE: 'announcements.create',
    ANNOUNCEMENTS_UPDATE: 'announcements.update',
    ANNOUNCEMENTS_DELETE: 'announcements.delete',

    // Reports
    REPORTS_VIEW: 'reports.view',
    REPORTS_CREATE: 'reports.create',
    REPORTS_MANAGE: 'reports.manage',

    // Settings & Configuration
    SETTINGS_VIEW: 'settings.view',
    SETTINGS_UPDATE: 'settings.update',
    SETTINGS_MANAGE: 'settings.manage',

    // Timetable Management
    TIMETABLE_VIEW: 'timetable.view',
    TIMETABLE_CREATE: 'timetable.create',
    TIMETABLE_UPDATE: 'timetable.update',
    TIMETABLE_DELETE: 'timetable.delete',

    // Library Management
    LIBRARY_VIEW: 'library.view',
    LIBRARY_CREATE: 'library.create',
    LIBRARY_UPDATE: 'library.update',
    LIBRARY_DELETE: 'library.delete',

    // Transport Management
    TRANSPORT_VIEW: 'transport.view',
    TRANSPORT_CREATE: 'transport.create',
    TRANSPORT_UPDATE: 'transport.update',
    TRANSPORT_DELETE: 'transport.delete',

    // Tertiary Education
    COURSES_VIEW: 'courses.view',
    COURSES_CREATE: 'courses.create',
    COURSES_UPDATE: 'courses.update',
    COURSES_DELETE: 'courses.delete',

    PROGRAMS_VIEW: 'programs.view',
    PROGRAMS_CREATE: 'programs.create',
    PROGRAMS_UPDATE: 'programs.update',
    PROGRAMS_DELETE: 'programs.delete',

    // LMS
    LMS_VIEW: 'lms.view',
    LMS_CREATE: 'lms.create',
    LMS_UPDATE: 'lms.update',
    LMS_DELETE: 'lms.delete',

    // Alumni
    ALUMNI_VIEW: 'alumni.view',
    ALUMNI_CREATE: 'alumni.create',
    ALUMNI_UPDATE: 'alumni.update',

    // Audit & System
    AUDIT_VIEW: 'audit.view',
    SYSTEM_MANAGE: 'system.manage',
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

/**
 * Permission categories for UI grouping
 */
export const PERMISSION_CATEGORIES = {
    ACADEMIC: 'Academic Operations',
    FINANCIAL: 'Financial Management',
    ADMINISTRATION: 'Administration',
    COMMUNICATION: 'Communication',
    TERTIARY: 'Tertiary Education',
    SYSTEM: 'System & Settings',
} as const;

/**
 * Map permissions to categories
 */
export const PERMISSION_TO_CATEGORY: Record<Permission, keyof typeof PERMISSION_CATEGORIES> = {
    // Academic
    [PERMISSIONS.STUDENTS_VIEW]: 'ACADEMIC',
    [PERMISSIONS.STUDENTS_CREATE]: 'ACADEMIC',
    [PERMISSIONS.STUDENTS_UPDATE]: 'ACADEMIC',
    [PERMISSIONS.STUDENTS_DELETE]: 'ACADEMIC',
    [PERMISSIONS.STUDENTS_MANAGE]: 'ACADEMIC',
    [PERMISSIONS.GRADES_VIEW]: 'ACADEMIC',
    [PERMISSIONS.GRADES_CREATE]: 'ACADEMIC',
    [PERMISSIONS.GRADES_UPDATE]: 'ACADEMIC',
    [PERMISSIONS.GRADES_DELETE]: 'ACADEMIC',
    [PERMISSIONS.GRADES_MANAGE]: 'ACADEMIC',
    [PERMISSIONS.ATTENDANCE_VIEW]: 'ACADEMIC',
    [PERMISSIONS.ATTENDANCE_CREATE]: 'ACADEMIC',
    [PERMISSIONS.ATTENDANCE_UPDATE]: 'ACADEMIC',
    [PERMISSIONS.ATTENDANCE_DELETE]: 'ACADEMIC',
    [PERMISSIONS.TIMETABLE_VIEW]: 'ACADEMIC',
    [PERMISSIONS.TIMETABLE_CREATE]: 'ACADEMIC',
    [PERMISSIONS.TIMETABLE_UPDATE]: 'ACADEMIC',
    [PERMISSIONS.TIMETABLE_DELETE]: 'ACADEMIC',
    [PERMISSIONS.LIBRARY_VIEW]: 'ACADEMIC',
    [PERMISSIONS.LIBRARY_CREATE]: 'ACADEMIC',
    [PERMISSIONS.LIBRARY_UPDATE]: 'ACADEMIC',
    [PERMISSIONS.LIBRARY_DELETE]: 'ACADEMIC',

    // Financial
    [PERMISSIONS.FEES_VIEW]: 'FINANCIAL',
    [PERMISSIONS.FEES_CREATE]: 'FINANCIAL',
    [PERMISSIONS.FEES_UPDATE]: 'FINANCIAL',
    [PERMISSIONS.FEES_DELETE]: 'FINANCIAL',
    [PERMISSIONS.FEES_MANAGE]: 'FINANCIAL',
    [PERMISSIONS.PAYMENTS_VIEW]: 'FINANCIAL',
    [PERMISSIONS.PAYMENTS_CREATE]: 'FINANCIAL',
    [PERMISSIONS.PAYMENTS_UPDATE]: 'FINANCIAL',
    [PERMISSIONS.PAYMENTS_MANAGE]: 'FINANCIAL',

    // Administration
    [PERMISSIONS.STAFF_VIEW]: 'ADMINISTRATION',
    [PERMISSIONS.STAFF_CREATE]: 'ADMINISTRATION',
    [PERMISSIONS.STAFF_UPDATE]: 'ADMINISTRATION',
    [PERMISSIONS.STAFF_DELETE]: 'ADMINISTRATION',
    [PERMISSIONS.STAFF_MANAGE]: 'ADMINISTRATION',
    [PERMISSIONS.USERS_VIEW]: 'ADMINISTRATION',
    [PERMISSIONS.USERS_CREATE]: 'ADMINISTRATION',
    [PERMISSIONS.USERS_UPDATE]: 'ADMINISTRATION',
    [PERMISSIONS.USERS_DELETE]: 'ADMINISTRATION',
    [PERMISSIONS.USERS_MANAGE]: 'ADMINISTRATION',
    [PERMISSIONS.TRANSPORT_VIEW]: 'ADMINISTRATION',
    [PERMISSIONS.TRANSPORT_CREATE]: 'ADMINISTRATION',
    [PERMISSIONS.TRANSPORT_UPDATE]: 'ADMINISTRATION',
    [PERMISSIONS.TRANSPORT_DELETE]: 'ADMINISTRATION',

    // Communication
    [PERMISSIONS.MESSAGES_VIEW]: 'COMMUNICATION',
    [PERMISSIONS.MESSAGES_CREATE]: 'COMMUNICATION',
    [PERMISSIONS.ANNOUNCEMENTS_VIEW]: 'COMMUNICATION',
    [PERMISSIONS.ANNOUNCEMENTS_CREATE]: 'COMMUNICATION',
    [PERMISSIONS.ANNOUNCEMENTS_UPDATE]: 'COMMUNICATION',
    [PERMISSIONS.ANNOUNCEMENTS_DELETE]: 'COMMUNICATION',

    // Tertiary
    [PERMISSIONS.COURSES_VIEW]: 'TERTIARY',
    [PERMISSIONS.COURSES_CREATE]: 'TERTIARY',
    [PERMISSIONS.COURSES_UPDATE]: 'TERTIARY',
    [PERMISSIONS.COURSES_DELETE]: 'TERTIARY',
    [PERMISSIONS.PROGRAMS_VIEW]: 'TERTIARY',
    [PERMISSIONS.PROGRAMS_CREATE]: 'TERTIARY',
    [PERMISSIONS.PROGRAMS_UPDATE]: 'TERTIARY',
    [PERMISSIONS.PROGRAMS_DELETE]: 'TERTIARY',
    [PERMISSIONS.LMS_VIEW]: 'TERTIARY',
    [PERMISSIONS.LMS_CREATE]: 'TERTIARY',
    [PERMISSIONS.LMS_UPDATE]: 'TERTIARY',
    [PERMISSIONS.LMS_DELETE]: 'TERTIARY',
    [PERMISSIONS.ALUMNI_VIEW]: 'TERTIARY',
    [PERMISSIONS.ALUMNI_CREATE]: 'TERTIARY',
    [PERMISSIONS.ALUMNI_UPDATE]: 'TERTIARY',

    // System
    [PERMISSIONS.REPORTS_VIEW]: 'SYSTEM',
    [PERMISSIONS.REPORTS_CREATE]: 'SYSTEM',
    [PERMISSIONS.REPORTS_MANAGE]: 'SYSTEM',
    [PERMISSIONS.SETTINGS_VIEW]: 'SYSTEM',
    [PERMISSIONS.SETTINGS_UPDATE]: 'SYSTEM',
    [PERMISSIONS.SETTINGS_MANAGE]: 'SYSTEM',
    [PERMISSIONS.AUDIT_VIEW]: 'SYSTEM',
    [PERMISSIONS.SYSTEM_MANAGE]: 'SYSTEM',
};

/**
 * Helper to check if permission implies another
 * e.g., "students.manage" implies "students.view"
 */
export function permissionImplies(granted: Permission, required: Permission): boolean {
    // Exact match
    if (granted === required) return true;

    // Extract resource and action
    const [grantedResource, grantedAction] = granted.split('.');
    const [requiredResource, requiredAction] = required.split('.');

    // Different resources never imply each other
    if (grantedResource !== requiredResource) return false;

    // "manage" implies all other actions
    if (grantedAction === 'manage') return true;

    return false;
}

/**
 * Check if user has all required permissions
 */
export function hasAllPermissions(
    userPermissions: Permission[],
    requiredPermissions: Permission[]
): boolean {
    return requiredPermissions.every(required =>
        userPermissions.some(granted => permissionImplies(granted, required))
    );
}

/**
 * Check if user has any of the required permissions
 */
export function hasAnyPermission(
    userPermissions: Permission[],
    requiredPermissions: Permission[]
): boolean {
    return requiredPermissions.some(required =>
        userPermissions.some(granted => permissionImplies(granted, required))
    );
}
