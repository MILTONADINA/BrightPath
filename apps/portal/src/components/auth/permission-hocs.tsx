import React from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { type Permission } from '@/lib/rbac/permissions';
import { type Role } from '@/lib/rbac/roles';

/**
 * Higher-order component to wrap components with permission check
 */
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
