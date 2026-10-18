import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
  type ActorOrganizationScope,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';

const SNAPSHOT = Symbol('attendance-mark-authorization');
const MINTED_SNAPSHOTS = new WeakSet<object>();

/** Guard-derived authority consumed unchanged by the complete mark operation. */
export interface AttendanceMarkAuthorization {
  readonly userId: string;
  readonly tenantId: string;
  readonly authorizedRoleRows: readonly Readonly<ActorRoleRow>[];
  readonly organizationScope: {
    readonly tenantWide: boolean;
    readonly organizationIds: readonly string[];
  };
  readonly [SNAPSHOT]: true;
}

/** Reject direct/partial objects; only the factory can mint this capability. */
export function consumeAttendanceMarkAuthorization(
  value: AttendanceMarkAuthorization,
): AttendanceMarkAuthorization {
  const runtimeValue: unknown = value;
  if (
    typeof runtimeValue !== 'object' ||
    runtimeValue === null ||
    !MINTED_SNAPSHOTS.has(runtimeValue)
  ) {
    throw new ForbiddenException(
      'Trusted attendance authorization is required',
    );
  }
  const candidate = runtimeValue as AttendanceMarkAuthorization;
  if (
    candidate[SNAPSHOT] !== true ||
    typeof candidate.userId !== 'string' ||
    !candidate.userId ||
    typeof candidate.tenantId !== 'string' ||
    !candidate.tenantId ||
    candidate.authorizedRoleRows.length === 0 ||
    !candidate.authorizedRoleRows.every(
      (row) =>
        !!row &&
        typeof row === 'object' &&
        Object.isFrozen(row) &&
        typeof row.role === 'string' &&
        (row.organization_id == null ||
          typeof row.organization_id === 'string'),
    ) ||
    !candidate.organizationScope ||
    typeof candidate.organizationScope.tenantWide !== 'boolean' ||
    !Object.isFrozen(candidate) ||
    !Object.isFrozen(candidate.authorizedRoleRows) ||
    !Object.isFrozen(candidate.organizationScope) ||
    !Object.isFrozen(candidate.organizationScope.organizationIds)
  ) {
    throw new ForbiddenException(
      'Trusted attendance authorization is required',
    );
  }
  const rows = roleRowsAuthorizingCapabilities(
    candidate.authorizedRoleRows,
    ATTENDANCE_WRITE_ROLES,
  );
  const derived = normalizedScope(scopeFromRoleRows(rows));
  const supplied = normalizedScope({
    tenantWide: candidate.organizationScope.tenantWide,
    organizationIds: [...candidate.organizationScope.organizationIds],
  });
  if (
    rows.length !== candidate.authorizedRoleRows.length ||
    derived.tenantWide !== supplied.tenantWide ||
    derived.organizationIds.join('\0') !== supplied.organizationIds.join('\0')
  ) {
    throw new ForbiddenException(
      'Trusted attendance authorization is inconsistent',
    );
  }
  return candidate;
}

interface AttendanceMarkAuthorizationInput {
  userId: string;
  tenantId: string;
  authorizedRoleRows: readonly ActorRoleRow[];
  organizationScope: ActorOrganizationScope;
}

function normalizedScope(scope: ActorOrganizationScope) {
  return {
    tenantWide: scope.tenantWide,
    organizationIds: [...new Set(scope.organizationIds)].sort(),
  };
}

/**
 * Create the sole supported authorization input for attendance marking.
 * Internal callers must also supply a complete, capability-paired snapshot.
 */
export function createAttendanceMarkAuthorization(
  input: AttendanceMarkAuthorizationInput,
): AttendanceMarkAuthorization {
  if (!input.userId || !input.tenantId || !input.authorizedRoleRows.length) {
    throw new ForbiddenException('Attendance authorization is incomplete');
  }
  const rows = roleRowsAuthorizingCapabilities(
    input.authorizedRoleRows,
    ATTENDANCE_WRITE_ROLES,
  );
  if (rows.length !== input.authorizedRoleRows.length) {
    throw new ForbiddenException(
      'Attendance authority contains a non-authorizing role row',
    );
  }
  const derived = normalizedScope(scopeFromRoleRows(rows));
  const supplied = normalizedScope(input.organizationScope);
  if (
    derived.tenantWide !== supplied.tenantWide ||
    derived.organizationIds.join('\0') !== supplied.organizationIds.join('\0')
  ) {
    throw new ForbiddenException(
      'Attendance organization scope is inconsistent',
    );
  }
  const frozenRows = Object.freeze(
    rows.map((row) =>
      Object.freeze({
        role: row.role,
        organization_id: row.organization_id ?? null,
      }),
    ),
  );
  const frozenScope = Object.freeze({
    tenantWide: derived.tenantWide,
    organizationIds: Object.freeze([...derived.organizationIds]),
  });
  const snapshot = Object.freeze({
    userId: input.userId,
    tenantId: input.tenantId,
    authorizedRoleRows: frozenRows,
    organizationScope: frozenScope,
    [SNAPSHOT]: true as const,
  });
  MINTED_SNAPSHOTS.add(snapshot);
  return snapshot;
}

/** Capture the RolesGuard decision once at the HTTP boundary. */
export function attendanceMarkAuthorizationFromRequest(
  request: RoleScopedRequest,
): AttendanceMarkAuthorization {
  if (
    !request.tenantId ||
    !request.user.tenant_id ||
    request.tenantId !== request.user.tenant_id ||
    !request.authorizedRoleRows ||
    !request.organizationScope
  ) {
    throw new ForbiddenException('Attendance guard context is incomplete');
  }
  return createAttendanceMarkAuthorization({
    userId: request.user.sub,
    tenantId: request.tenantId,
    authorizedRoleRows: request.authorizedRoleRows,
    organizationScope: request.organizationScope,
  });
}
