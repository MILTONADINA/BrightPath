import { ForbiddenException } from '@nestjs/common';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ActorOrganizationScope,
  ActorRoleRow,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { COMM_SENDER_ROLES } from './comm-admin.access';

const SENDER_ROLES = new Set(
  COMM_SENDER_ROLES.map((role) => normalizeRole(role)).filter(
    (role): role is NonNullable<typeof role> => role !== null,
  ),
);

export function canonicalCommunicationProjectionRoles(
  roles: readonly unknown[],
): string[] {
  if (!Array.isArray(roles) || roles.length === 0) {
    throw new ForbiddenException(
      'Route-authorized communication roles are required',
    );
  }
  const normalized = roles.map((role) => {
    if (typeof role !== 'string') return null;
    const canonical = normalizeRole(role);
    return canonical &&
      expandRoleImplications([canonical]).some((candidate) =>
        SENDER_ROLES.has(candidate),
      )
      ? canonical
      : null;
  });
  if (normalized.some((role) => role === null)) {
    throw new ForbiddenException('Invalid communication role context');
  }
  return [...new Set(normalized as string[])];
}

function canonicalKnownRoles(roles: readonly unknown[]): string[] {
  if (!Array.isArray(roles) || roles.length === 0) {
    throw new ForbiddenException(
      'Route-authorized communication roles are required',
    );
  }
  const normalized = roles.map((role) =>
    typeof role === 'string' ? normalizeRole(role) : null,
  );
  if (normalized.some((role) => role === null)) {
    throw new ForbiddenException('Invalid communication role context');
  }
  return [...new Set(normalized as string[])];
}

function sameStrings(left: readonly string[], right: readonly string[]) {
  if (left.length !== right.length) return false;
  const expected = new Set(right);
  return (
    expected.size === right.length && left.every((value) => expected.has(value))
  );
}

/**
 * Validate RolesGuard's route-specific attachments, then recover the ASSIGNED
 * role identity from each authorizing row. `authorizedRoles` contains effective
 * route roles (including implications), so it is validation evidence only and
 * must never become a per-role communication policy identity.
 */
export function communicationAssignedPolicyRolesFromRequest(
  request: {
    authorizedRoles?: readonly unknown[];
    authorizedRoleRows?: ActorRoleRow[];
    organizationScope?: ActorOrganizationScope;
  },
  allowedEffectiveRoles?: readonly string[],
): string[] {
  const { authorizedRoles, authorizedRoleRows, organizationScope } = request;
  if (
    !Array.isArray(authorizedRoles) ||
    authorizedRoles.length === 0 ||
    !Array.isArray(authorizedRoleRows) ||
    authorizedRoleRows.length === 0 ||
    !organizationScope ||
    typeof organizationScope.tenantWide !== 'boolean' ||
    !Array.isArray(organizationScope.organizationIds)
  ) {
    throw new ForbiddenException(
      'Route-authorized communication role context is required',
    );
  }

  const effectiveRoles = canonicalKnownRoles(authorizedRoles);
  if (allowedEffectiveRoles) {
    const allowed = new Set(canonicalKnownRoles(allowedEffectiveRoles));
    if (effectiveRoles.some((role) => !allowed.has(role))) {
      throw new ForbiddenException('Invalid communication role context');
    }
  }
  const effectiveRoleSet = new Set(effectiveRoles);

  const derivedEffectiveRoles = new Set<string>();
  const assignedRoles = new Set<string>();
  for (const row of authorizedRoleRows) {
    if (
      !row ||
      typeof row.role !== 'string' ||
      !Object.prototype.hasOwnProperty.call(row, 'organization_id') ||
      (row.organization_id !== null &&
        (typeof row.organization_id !== 'string' || !row.organization_id))
    ) {
      throw new ForbiddenException('Invalid communication role-row context');
    }
    const normalized = normalizeRole(row.role);
    if (!normalized) {
      throw new ForbiddenException('Invalid communication role-row context');
    }
    const matches = expandRoleImplications([normalized]).filter((role) =>
      effectiveRoleSet.has(role),
    );
    if (matches.length === 0) {
      throw new ForbiddenException('Inconsistent communication role context');
    }
    matches.forEach((role) => derivedEffectiveRoles.add(role));
    assignedRoles.add(normalized);
  }

  if (!sameStrings(effectiveRoles, [...derivedEffectiveRoles])) {
    throw new ForbiddenException('Inconsistent communication role context');
  }

  const derivedScope = scopeFromRoleRows(authorizedRoleRows);
  const scopeIds = organizationScope.organizationIds;
  if (
    scopeIds.some((id) => typeof id !== 'string' || !id) ||
    derivedScope.tenantWide !== organizationScope.tenantWide ||
    !sameStrings(derivedScope.organizationIds, scopeIds)
  ) {
    throw new ForbiddenException('Inconsistent communication scope context');
  }

  return [...assignedRoles];
}

export function communicationProjectionRolesFromRequest(
  request: Pick<
    RoleScopedRequest,
    'authorizedRoles' | 'authorizedRoleRows' | 'organizationScope'
  >,
): string[] {
  return communicationAssignedPolicyRolesFromRequest(
    request,
    COMM_SENDER_ROLES,
  );
}
