import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { NotFoundException } from '@nestjs/common';

/** Full-catalog reads; DRIVER remains on the controller's assigned-only branch. */
export const TRANSPORT_ROUTE_LIST_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.PARENT,
  UserRole.TRANSPORT_OFFICER,
] as const;

export const TRANSPORT_VEHICLE_LIST_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.TRANSPORT_OFFICER,
] as const;

export const TRANSPORT_ROUTE_DETAIL_ROLES = [
  ...TRANSPORT_ROUTE_LIST_ROLES,
  UserRole.DRIVER,
] as const;

export const TRANSPORT_VEHICLE_DETAIL_ROLES = [
  ...TRANSPORT_VEHICLE_LIST_ROLES,
  UserRole.DRIVER,
] as const;

export const TRANSPORT_DRIVER_LIST_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

export const TRANSPORT_STATS_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

export const TRANSPORT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

export const TRANSPORT_ASSIGNMENT_READ_ROLES = [
  ...TRANSPORT_WRITE_ROLES,
  UserRole.TEACHER,
] as const;

export const TRANSPORT_OPERATION_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TRANSPORT_OFFICER,
] as const;

export type TransportOrganizationWhere = {
  organization_id?: { in: string[] };
};

export const MISSING_TRANSPORT_ACTOR = '00000000-0000-0000-0000-000000000000';

export async function resolveTransportOrganizationScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
}

export function transportOrganizationWhere(
  scope: ActorOrganizationScope,
): TransportOrganizationWhere {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** Resolve only role rows that independently authorize the selected read. */
export async function resolveTransportReadOrganizationWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<TransportOrganizationWhere> {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  return transportOrganizationWhere(scope);
}

export async function authorizedTransportVehicleIds(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<string[]> {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const vehicles = await prisma.transport_vehicles.findMany({
    // prisma-scan-allow-unbounded: complete authorization materialization; a
    // page could omit a vehicle whose scalar id is the only trip/fuel FK.
    where: { tenant_id: tenantId, ...transportOrganizationWhere(scope) },
    select: { id: true },
  });
  return vehicles.map(({ id }) => id);
}

export function assertTransportTargetOrganization(
  scope: ActorOrganizationScope,
  row: { organization_id: string } | null,
  subject: string,
): string {
  if (!row) throw new NotFoundException(`${subject} not found`);
  assertScopeCoversOrganization(scope, row.organization_id, subject);
  return row.organization_id;
}
