/**
 * Permission Gate Components
 * 
 * Declarative components for permission-based rendering
 */

import React from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { type Permission } from '@/lib/rbac/permissions';
import { type Role } from '@/lib/rbac/roles';

interface PermissionGateProps {
    /**
     * Required permission(s) to render children
     */
    permission?: Permission;
    permissions?: Permission[];

    /**
     * Require all permissions or any permission
     */
    requireAll?: boolean;

    /**
     * Component to render when permission denied
     */
    fallback?: React.ReactNode;

    /**
     * Children to render when permission granted
     */
    children: React.ReactNode;
}

/**
 * Renders children only if user has required permission(s)
 * 
 * @example
 * <PermissionGate permission={PERMISSIONS.STUDENTS_CREATE}>
 *   <Button>Add Student</Button>
 * </PermissionGate>
 * 
 * @example
 * <PermissionGate 
 *   permissions={[PERMISSIONS.STUDENTS_VIEW, PERMISSIONS.STUDENTS_UPDATE]}
 *   requireAll={true}
 * >
 *   <StudentEditForm />
 * </PermissionGate>
 */
export function PermissionGate({
    permission,
    permissions,
    requireAll = false,
    fallback = null,
    children,
}: PermissionGateProps) {
    const { hasPermission, hasAll, hasAny, isLoading } = usePermissions();

    // Still loading permissions
    if (isLoading) {
        return null; // Or loading skeleton
    }

    let hasAccess = false;

    if (permission) {
        hasAccess = hasPermission(permission);
    } else if (permissions && permissions.length > 0) {
        hasAccess = requireAll
            ? hasAll(permissions)
            : hasAny(permissions);
    } else {
        // No permissions specified, allow access
        hasAccess = true;
    }

    return hasAccess ? <>{children}</> : <>{fallback}</>;
}

interface RoleGateProps {
    /**
     * Required role(s) to render children
     */
    role?: Role;
    roles?: Role[];

    /**
     * Require all roles or any role
     */
    requireAll?: boolean;

    /**
     * Component to render when role check fails
     */
    fallback?: React.ReactNode;

    /**
     * Children to render when role check passes
     */
    children: React.ReactNode;
}

/**
 * Renders children only if user has required role(s)
 * 
 * @example
 * <RoleGate role={ROLES.TEACHER}>
 *   <GradeEntryPanel />
 * </RoleGate>
 * 
 * @example
 * <RoleGate roles={[ROLES.PRINCIPAL, ROLES.ADMIN]}>
 *   <AdminPanel />
 * </RoleGate>
 */
export function RoleGate({
    role,
    roles,
    requireAll = false,
    fallback = null,
    children,
}: RoleGateProps) {
    const { hasRole, hasAnyRole, roles: userRoles, isLoading } = usePermissions();

    // Still loading roles
    if (isLoading) {
        return null;
    }

    let hasAccess = false;

    if (role) {
        hasAccess = hasRole(role);
    } else if (roles && roles.length > 0) {
        if (requireAll) {
            hasAccess = roles.every(r => userRoles.includes(r));
        } else {
            hasAccess = hasAnyRole(roles);
        }
    } else {
        // No roles specified, allow access
        hasAccess = true;
    }

    return hasAccess ? <>{children}</> : <>{fallback}</>;
}

interface ConditionalRenderProps {
    /**
     * Condition to check
     */
    condition: boolean;

    /**
     * Children to render when condition is true
     */
    children: React.ReactNode;

    /**
     * Component to render when condition is false
     */
    fallback?: React.ReactNode;
}

/**
 * Simple conditional render component
 * Useful for permission-based UI elements
 */
export function ConditionalRender({
    condition,
    children,
    fallback = null,
}: ConditionalRenderProps) {
    return condition ? <>{children}</> : <>{fallback}</>;
}

/**
 * Higher-order component to wrap components with permission check
 */
// eslint-disable-next-line react-refresh/only-export-components
export function withPermission<P extends object>(
    Component: React.ComponentType<P>,
    permission: Permission,
    fallback?: React.ReactNode
) {
    return function PermissionWrappedComponent(props: P) {
        const { hasPermission, isLoading } = usePermissions();

        if (isLoading) return null;
        if (!hasPermission(permission)) return <>{fallback}</>;

        return <Component {...props} />;
    };
}

/**
 * Higher-order component to wrap components with role check
 */
// eslint-disable-next-line react-refresh/only-export-components
export function withRole<P extends object>(
    Component: React.ComponentType<P>,
    role: Role,
    fallback?: React.ReactNode
) {
    return function RoleWrappedComponent(props: P) {
        const { hasRole, isLoading } = usePermissions();

        if (isLoading) return null;
        if (!hasRole(role)) return <>{fallback}</>;

        return <Component {...props} />;
    };
}
