// Organization-aware account-provisioning authorization.
//
// A user_roles row's organization_id is part of the authority it grants:
// NULL is tenant-wide, while a UUID grants the role only inside that
// organization. Checking `role` separately from `organization_id` lets an
// admin role in school A borrow an unrelated membership in school B and create
// accounts there. Evaluate capability and scope on the SAME durable role row.

import { canInviteRole, type InviteGateResult } from "./invitation-roles.ts";

export interface ScopedProvisioningRoleRow {
  role: string | null | undefined;
  organization_id?: unknown;
}

function normalizedOrganizationId(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || !value.trim()) return undefined;
  return value.trim().toLowerCase();
}

/**
 * Permit `targetRole` only when one role row carries BOTH the provisioning
 * capability and authority over `targetOrganizationId`.
 */
export function canProvisionRoleInOrganization(
  roles: ReadonlyArray<ScopedProvisioningRoleRow> | null | undefined,
  targetRole: string,
  targetOrganizationId: string | null,
): InviteGateResult {
  if (!roles || roles.length === 0) {
    return { ok: false, reason: "Inviter has no roles in this tenant" };
  }

  const target = normalizedOrganizationId(targetOrganizationId);
  if (target === undefined) {
    return { ok: false, reason: "Target organization is invalid" };
  }

  let hasProvisioningCapability = false;
  let lastReason: string | undefined;
  for (const row of roles) {
    const roleGate = canInviteRole(row.role, targetRole);
    if (!roleGate.ok) {
      lastReason = roleGate.reason;
      continue;
    }
    hasProvisioningCapability = true;

    const roleOrganization = normalizedOrganizationId(row.organization_id);
    if (
      roleOrganization === null ||
      (target !== null && roleOrganization === target)
    ) {
      return roleGate;
    }
  }

  return {
    ok: false,
    reason: hasProvisioningCapability
      ? "Not permitted to create accounts in this organization"
      : lastReason ?? "Insufficient privilege to create users",
  };
}
