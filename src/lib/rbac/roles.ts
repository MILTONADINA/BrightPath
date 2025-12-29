/**
 * Role Definitions and Hierarchy for BrightPath
 * 
 * Roles are hierarchical with levels 0-100:
 * - Lower number = higher authority
 * - Higher authority can manage lower authority roles
 */

import { PERMISSIONS, type Permission } from './permissions';

export const ROLES = {
    // Platform/System Roles (Level 0-10)
    PLATFORM_ADMIN: 'platform_admin',

    // School Management Roles (Level 10-30)
    SCHOOL_OWNER: 'school_owner',
    PRINCIPAL: 'principal',
    ADMIN: 'admin',

    // Financial Roles (Level 30)
    BURSAR: 'bursar',

    // Academic Staff (Level 40-50)
    HOD: 'hod', // Head of Department
    CLASS_TEACHER: 'class_teacher',
    TEACHER: 'teacher',

    // Support Staff (Level 50-60)
    LIBRARIAN: 'librarian',
    NURSE: 'nurse',
    COUNSELOR: 'counselor',

    // User Roles (Level 80-100)
    PARENT: 'parent',
    STUDENT: 'student',
} as const;

export type Role = typeof ROLES[keyof typeof ROLES];

/**
 * Role metadata
 */
export interface RoleDefinition {
    name: Role;
    displayName: string;
    description: string;
    level: number;
    type: 'system' | 'school' | 'guardian' | 'learner';
    permissions: Permission[];
    color?: string; // For UI badges
    isDefault?: boolean;
}

/**
 * Complete role definitions with permissions
 */
export const ROLE_DEFINITIONS: Record<Role, RoleDefinition> = {
    [ROLES.PLATFORM_ADMIN]: {
        name: ROLES.PLATFORM_ADMIN,
        displayName: 'Platform Administrator',
        description: 'Full platform access across all tenants',
        level: 0,
        type: 'system',
        color: 'red',
        permissions: [PERMISSIONS.SYSTEM_MANAGE], // Implies all permissions
    },

    [ROLES.SCHOOL_OWNER]: {
        name: ROLES.SCHOOL_OWNER,
        displayName: 'School Owner',
        description: 'School owner with full tenant access',
        level: 10,
        type: 'school',
        color: 'purple',
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_MANAGE,
            PERMISSIONS.USERS_MANAGE,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.GRADES_MANAGE,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_MANAGE,
            PERMISSIONS.SETTINGS_MANAGE,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.PRINCIPAL]: {
        name: ROLES.PRINCIPAL,
        displayName: 'Principal / Head Teacher',
        description: 'School principal with administrative access',
        level: 20,
        type: 'school',
        color: 'blue',
        permissions: [
            PERMISSIONS.STUDENTS_MANAGE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.STAFF_UPDATE,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.FEES_UPDATE,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_CREATE,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
            PERMISSIONS.AUDIT_VIEW,
        ],
    },

    [ROLES.ADMIN]: {
        name: ROLES.ADMIN,
        displayName: 'Administrator',
        description: 'School administrator',
        level: 30,
        type: 'school',
        color: 'indigo',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_CREATE,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.STAFF_VIEW,
            PERMISSIONS.USERS_VIEW,
            PERMISSIONS.USERS_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.PAYMENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.SETTINGS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.ANNOUNCEMENTS_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.TRANSPORT_VIEW,
        ],
    },

    [ROLES.BURSAR]: {
        name: ROLES.BURSAR,
        displayName: 'Bursar / Finance Officer',
        description: 'Financial management',
        level: 30,
        type: 'school',
        color: 'green',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.FEES_MANAGE,
            PERMISSIONS.PAYMENTS_MANAGE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
        ],
    },

    [ROLES.HOD]: {
        name: ROLES.HOD,
        displayName: 'Head of Department',
        description: 'Department head with subject oversight',
        level: 35,
        type: 'school',
        color: 'cyan',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.GRADES_UPDATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.TIMETABLE_UPDATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
        ],
    },

    [ROLES.CLASS_TEACHER]: {
        name: ROLES.CLASS_TEACHER,
        displayName: 'Class Teacher',
        description: 'Class teacher with additional responsibilities',
        level: 40,
        type: 'school',
        color: 'teal',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.STUDENTS_UPDATE,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.FEES_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.REPORTS_CREATE,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.TEACHER]: {
        name: ROLES.TEACHER,
        displayName: 'Teacher',
        description: 'Teaching staff',
        level: 40,
        type: 'school',
        color: 'blue',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.GRADES_VIEW,
            PERMISSIONS.GRADES_CREATE,
            PERMISSIONS.ATTENDANCE_VIEW,
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.LMS_CREATE,
        ],
    },

    [ROLES.LIBRARIAN]: {
        name: ROLES.LIBRARIAN,
        displayName: 'Librarian',
        description: 'Library management',
        level: 50,
        type: 'school',
        color: 'amber',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.LIBRARY_CREATE,
            PERMISSIONS.LIBRARY_UPDATE,
            PERMISSIONS.LIBRARY_DELETE,
            PERMISSIONS.REPORTS_VIEW,
        ],
    },

    [ROLES.NURSE]: {
        name: ROLES.NURSE,
        displayName: 'School Nurse',
        description: 'Medical and health services',
        level: 50,
        type: 'school',
        color: 'pink',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
        ],
    },

    [ROLES.COUNSELOR]: {
        name: ROLES.COUNSELOR,
        displayName: 'Counselor',
        description: 'Student counseling services',
        level: 50,
        type: 'school',
        color: 'violet',
        permissions: [
            PERMISSIONS.STUDENTS_VIEW,
            PERMISSIONS.REPORTS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },

    [ROLES.PARENT]: {
        name: ROLES.PARENT,
        displayName: 'Parent / Guardian',
        description: 'Parent or guardian of student(s)',
        level: 80,
        type: 'guardian',
        color: 'orange',
        isDefault: true,
        permissions: [
            // Note: Parents have special RLS policies restricting to own children
            PERMISSIONS.STUDENTS_VIEW, // Own children only
            PERMISSIONS.GRADES_VIEW, // Own children only
            PERMISSIONS.ATTENDANCE_VIEW, // Own children only
            PERMISSIONS.FEES_VIEW, // Own children only
            PERMISSIONS.PAYMENTS_VIEW, // Own children only
            PERMISSIONS.PAYMENTS_CREATE, // Can make payments
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
        ],
    },

    [ROLES.STUDENT]: {
        name: ROLES.STUDENT,
        displayName: 'Student',
        description: 'Student account',
        level: 100,
        type: 'learner',
        color: 'gray',
        permissions: [
            PERMISSIONS.GRADES_VIEW, // Own grades only
            PERMISSIONS.ATTENDANCE_VIEW, // Own attendance only
            PERMISSIONS.FEES_VIEW, // Own fees only
            PERMISSIONS.ANNOUNCEMENTS_VIEW,
            PERMISSIONS.TIMETABLE_VIEW,
            PERMISSIONS.LIBRARY_VIEW,
            PERMISSIONS.LMS_VIEW,
            PERMISSIONS.MESSAGES_VIEW,
            PERMISSIONS.MESSAGES_CREATE,
        ],
    },
};

/**
 * Get role definition by name
 */
export function getRoleDefinition(role: Role): RoleDefinition | undefined {
    return ROLE_DEFINITIONS[role];
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: Role): Permission[] {
    return ROLE_DEFINITIONS[role]?.permissions || [];
}

/**
 * Check if role A can manage role B (based on hierarchy)
 */
export function canManageRole(managerRole: Role, targetRole: Role): boolean {
    const manager = ROLE_DEFINITIONS[managerRole];
    const target = ROLE_DEFINITIONS[targetRole];

    if (!manager || !target) return false;

    // Lower level number = higher authority
    return manager.level < target.level;
}

/**
 * Get all roles that can be managed by a given role
 */
export function getManageableRoles(role: Role): Role[] {
    const roleDefinition = ROLE_DEFINITIONS[role];
    if (!roleDefinition) return [];

    return Object.values(ROLES).filter(targetRole =>
        canManageRole(role, targetRole)
    );
}

/**
 * Get permissions for multiple roles (union)
 */
export function getCombinedPermissions(roles: Role[]): Permission[] {
    const permissionSet = new Set<Permission>();

    roles.forEach(role => {
        getRolePermissions(role).forEach(permission => {
            permissionSet.add(permission);
        });
    });

    return Array.from(permissionSet);
}
