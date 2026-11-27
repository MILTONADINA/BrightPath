import { APP_ROLES as ROLES, ROLE_HIERARCHY } from "@brightpath/shared/roles";
import { PERMISSIONS } from "./permissions";
import type { Role, RoleDefinition } from "./roles";

export const PLATFORM_ROLE_DEFINITIONS: Partial<
  Record<Role, RoleDefinition>
> = {
  [ROLES.VENDOR]: {
    name: ROLES.VENDOR,
    displayName: "Platform Vendor",
    description: "Platform vendor with metrics access, no school data",
    level: 1,
    type: "system",
    color: "gray",
    permissions: [PERMISSIONS.AUDIT_VIEW],
  },

  [ROLES.PLATFORM_ADMIN]: {
    name: ROLES.PLATFORM_ADMIN,
    displayName: "Platform Administrator",
    description: "Full platform access across all tenants",
    level: ROLE_HIERARCHY.platform_admin,
    type: "system",
    color: "red",
    permissions: [PERMISSIONS.SYSTEM_MANAGE],
  },
};
