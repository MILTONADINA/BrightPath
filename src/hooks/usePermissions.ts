/**
 * usePermissions Hook
 * 
 * Provides permission checking capabilities throughout the application
 * Based on user roles and RLS policies
 */

import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
    type Permission,
    hasAllPermissions,
    hasAnyPermission,
    permissionImplies
} from '@/lib/rbac/permissions';
import { type Role, getCombinedPermissions } from '@/lib/rbac/roles';

export interface UsePermissionsReturn {
    /**
     * User's complete list of permissions (from all roles)
     */
    permissions: Permission[];

    /**
     * User's roles
     */
    roles: Role[];

    /**
     * Check if user has a specific permission
     */
    hasPermission: (permission: Permission) => boolean;

    /**
     * Check if user has all specified permissions
     */
    hasAll: (permissions: Permission[]) => boolean;

    /**
     * Check if user has any of the specified permissions
     */
    hasAny: (permissions: Permission[]) => boolean;

    /**
     * Check if user has a specific role
     */
    hasRole: (role: Role) => boolean;

    /**
     * Check if user has  any of the specified roles
     */
    hasAnyRole: (roles: Role[]) => boolean;

    /**
     * Check if user is in own tenant
     */
    isOwnTenant: (tenantId: string) => boolean;

    /**
     * Loading state
     */
    isLoading: boolean;
}

/**
 * Hook to access and check user permissions
 */
export function usePermissions(): UsePermissionsReturn {
    const { user, profile, roles: authRoles, isLoading } = useAuth();

    // Get user roles from AuthContext (loaded from user_roles table)
    const roles = useMemo<Role[]>(() => {
        if (!authRoles || authRoles.length === 0) return [];
        return authRoles.map((r: { role: string }) => r.role as Role);
    }, [authRoles]);

    // Calculate combined permissions from all roles
    const permissions = useMemo<Permission[]>(() => {
        if (!roles.length) return [];
        return getCombinedPermissions(roles);
    }, [roles]);

    // Check if user has specific permission
    const hasPermission = useMemo(
        () => (permission: Permission): boolean => {
            if (!permissions.length) return false;
            return permissions.some(p => permissionImplies(p, permission));
        },
        [permissions]
    );

    // Check if user has all permissions
    const hasAll = useMemo(
        () => (requiredPermissions: Permission[]): boolean => {
            if (!permissions.length) return false;
            return hasAllPermissions(permissions, requiredPermissions);
        },
        [permissions]
    );

    // Check if user has any permission
    const hasAny = useMemo(
        () => (requiredPermissions: Permission[]): boolean => {
            if (!permissions.length) return false;
            return hasAnyPermission(permissions, requiredPermissions);
        },
        [permissions]
    );

    // Check if user has specific role
    const hasRole = useMemo(
        () => (role: Role): boolean => {
            return roles.includes(role);
        },
        [roles]
    );

    // Check if user has any of the specified roles
    const hasAnyRole = useMemo(
        () => (requiredRoles: Role[]): boolean => {
            return requiredRoles.some(role => roles.includes(role));
        },
        [roles]
    );

    // Check if resource belongs to user's tenant
    const isOwnTenant = useMemo(
        () => (tenantId: string): boolean => {
            return profile?.tenant_id === tenantId;
        },
        [profile]
    );

    return {
        permissions,
        roles,
        hasPermission,
        hasAll,
        hasAny,
        hasRole,
        hasAnyRole,
        isOwnTenant,
        isLoading,
    };
}

/**
 * Simple hook to check a single permission
 * Useful for conditional rendering
 */
export function useHasPermission(permission: Permission): boolean {
    const { hasPermission } = usePermissions();
    return hasPermission(permission);
}

/**
 * Simple hook to check if user has a role
 */
export function useHasRole(role: Role): boolean {
    const { hasRole } = usePermissions();
    return hasRole(role);
}

/**
 * Hook to check if user can access a resource
 * Combines permission check with tenant check
 */
export function useCanAccess(
    permission: Permission,
    tenantId?: string
): boolean {
    const { hasPermission, isOwnTenant } = usePermissions();

    // Check permission
    if (!hasPermission(permission)) return false;

    // If tenantId provided, verify it matches user's tenant
    if (tenantId && !isOwnTenant(tenantId)) return false;

    return true;
}
