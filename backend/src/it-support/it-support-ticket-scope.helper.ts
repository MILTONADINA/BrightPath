import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

const MANAGER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TECHNICIAN,
] as const;

export function requireItSupportScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope) {
    throw new ForbiddenException('IT support organization scope is required');
  }
  return scope;
}

function managerScope(
  rows: readonly ActorRoleRow[],
): ActorOrganizationScope | null {
  const managers = roleRowsAuthorizingCapabilities(rows, MANAGER_ROLES);
  return managers.length ? scopeFromRoleRows(managers) : null;
}

function jsonEquals(path: string, value: string) {
  return { settings: { path: [path], equals: value } };
}

/** Requesters see themselves; management rows add only their own schools. */
export async function ticketReadScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<Prisma.tenant_settingsWhereInput> {
  if (!tenantId || !actorUserId) {
    throw new ForbiddenException('IT support actor context is required');
  }
  const scope = managerScope(
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
  );
  if (scope?.tenantWide) return {};

  const visible: Prisma.tenant_settingsWhereInput[] = [
    jsonEquals('requested_by', actorUserId),
  ];
  for (const organizationId of scope?.organizationIds ?? []) {
    visible.push(jsonEquals('organization_id', organizationId));
  }
  return { AND: [{ OR: visible }] };
}

/** School-owned settings rows; unowned legacy rows need tenant-wide authority. */
export function organizationSettingsWhere(
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.tenant_settingsWhereInput {
  const scope = requireItSupportScope(scopeValue);
  if (scope.tenantWide) return {};
  if (scope.organizationIds.length === 0) return { id: { in: [] } };
  return {
    AND: [
      {
        OR: scope.organizationIds.map((organizationId) =>
          jsonEquals('organization_id', organizationId),
        ),
      },
    ],
  };
}

/** SQL counterpart used by aggregate and atomic mutation paths. */
export function organizationSettingsSql(
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.Sql {
  const scope = requireItSupportScope(scopeValue);
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND settings->>'organization_id' IN (${Prisma.join(
    scope.organizationIds,
  )})`;
}

/** Resolve ticket ownership from server-held profile/role rows, never the DTO. */
export async function resolveTicketOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<string | null> {
  if (!tenantId || !actorUserId) {
    throw new ForbiddenException('IT support actor context is required');
  }
  const profile = await prisma.profiles.findFirst({
    where: { id: actorUserId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (profile?.organization_id) return profile.organization_id;

  const organizationIds = new Set(
    (await resolveActorRoleRows(prisma, tenantId, actorUserId))
      .map((row) => row.organization_id)
      .filter((id): id is string => typeof id === 'string'),
  );
  return organizationIds.size === 1 ? [...organizationIds][0] : null;
}

/** One statement owns category, tenant, organization and JSON merge authority. */
export async function updateTicketStatusAtomically(
  prisma: PrismaService,
  ticketId: string,
  tenantId: string,
  status: string,
  scope: ActorOrganizationScope | undefined,
): Promise<{ id: string; settings: Record<string, unknown> }> {
  if (!tenantId) throw new ForbiddenException('Tenant context required');
  const patch: Record<string, unknown> = { status };
  if (status === 'resolved') patch.resolved_at = new Date().toISOString();

  const rows = await prisma.$queryRaw<
    Array<{ id: string; settings: Record<string, unknown> }>
  >(Prisma.sql`
    UPDATE tenant_settings
    SET settings = COALESCE(settings, '{}'::jsonb) || ${JSON.stringify(
      patch,
    )}::jsonb,
        updated_at = NOW()
    WHERE id = ${ticketId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND LEFT(setting_category, LENGTH('it_ticket_')) = 'it_ticket_'
      ${organizationSettingsSql(scope)}
    RETURNING id, settings
  `);
  const updated = rows[0];
  if (!updated) throw new NotFoundException('Ticket not found');
  return updated;
}
