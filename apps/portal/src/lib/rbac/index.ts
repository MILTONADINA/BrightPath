/**
 * RBAC (Role-Based Access Control) Module
 * 
 * Export all RBAC-related utilities, types, and constants
 */

// Core definitions
export { PERMISSIONS, PERMISSION_CATEGORIES, PERMISSION_TO_CATEGORY } from './permissions';
export { ROLES, ROLE_DEFINITIONS, getRoleDefinition, getRolePermissions, canManageRole, getManageableRoles, getCombinedPermissions } from './roles';

// Utility functions
export { permissionImplies, hasAllPermissions, hasAnyPermission } from './permissions';

// Types
export type { Permission } from './permissions';
export type { Role, RoleDefinition } from './roles';

/**
 * Common RBAC patterns
 */

// Re-export for convenience
import { PERMISSIONS } from './permissions';
import { ROLES } from './roles';

export const isAdmin = (roles: string[]) => {
    const adminRoles: string[] = [
        ROLES.PLATFORM_ADMIN,
        ROLES.SCHOOL_OWNER,
        ROLES.PRINCIPAL,
        ROLES.ADMIN
    ];
    return roles.some(r => adminRoles.includes(r));
};

export const isTeacher = (roles: string[]) => {
    const teacherRoles: string[] = [
        ROLES.TEACHER,
        ROLES.CLASS_TEACHER,
        ROLES.HOD
    ];
    return roles.some(r => teacherRoles.includes(r));
};

export const isParent = (roles: string[]) => {
    return roles.includes(ROLES.PARENT);
};

export const isStudent = (roles: string[]) => {
    return roles.includes(ROLES.STUDENT);
};

/**
 * Quick permission checks
 */
export const CAN_MANAGE_STUDENTS = [
    PERMISSIONS.STUDENTS_MANAGE,
    PERMISSIONS.STUDENTS_CREATE,
    PERMISSIONS.STUDENTS_UPDATE
];

export const CAN_VIEW_STUDENTS = [PERMISSIONS.STUDENTS_VIEW];

export const CAN_MANAGE_FEES = [
    PERMISSIONS.FEES_MANAGE,
    PERMISSIONS.FEES_CREATE,
    PERMISSIONS.FEES_UPDATE
];

export const CAN_MANAGE_GRADES = [
    PERMISSIONS.GRADES_MANAGE,
    PERMISSIONS.GRADES_CREATE,
    PERMISSIONS.GRADES_UPDATE
];
