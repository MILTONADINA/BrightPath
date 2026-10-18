import { PERMISSIONS } from '@/lib/rbac-constants';

/**
 * Permission-to-role view derived from the shared role-to-permission contract.
 * FeatureGate consumes this inverse for presentation only; the backend remains
 * the authorization boundary.
 */
export const FEATURE_PERMISSIONS: Readonly<Record<string, readonly string[]>> =
  Object.freeze(
    Object.entries(PERMISSIONS).reduce<Record<string, string[]>>(
      (byPermission, [role, permissions]) => {
        for (const permission of permissions) {
          (byPermission[permission] ??= []).push(role);
        }
        return byPermission;
      },
      {},
    ),
  );
