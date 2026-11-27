import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { TvetPlacementCapability } from '../common/capabilities/tvet-placement.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import {
  PlacementCaseKind,
  PlacementRecoveryRoute,
  placementCaseFor,
} from './tvet-placement-case-catalogue';

const signalLogger = new Logger('PlacementCaseSignal');

/**
 * FR-017 observable signal: ids, kinds, routes and states only. No names,
 * photos, reasons or other free text ever reach the log line.
 */
export function emitPlacementCaseSignal(
  event: 'opened' | 'routed' | 'closed' | 'replayed',
  fields: {
    caseId: string;
    placementId: string;
    kind: string;
    state: string;
    route?: string | null;
    suspended?: boolean;
  },
): void {
  signalLogger.log(
    `placement_case_${event} case_id=${fields.caseId} placement_id=${fields.placementId}` +
      ` kind=${fields.kind} state=${fields.state}` +
      (fields.route ? ` route=${fields.route}` : '') +
      (fields.suspended ? ' transition=suspend' : ''),
  );
}

export interface ScopedPlacement {
  id: string;
  status: string;
  placement_version: number;
  organizationId: string;
}

/**
 * Loads the placement under tenant plus leaf-school predicates (Prisma bypasses
 * RLS) and asserts the capability for the actor in that school, deny by
 * default (OWNER-GRANT-001).
 */
export async function loadPlacementForCase(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  args: {
    placementId: string;
    tenantId: string;
    actorId: string;
    capability: TvetPlacementCapability;
    capabilityScope?: string;
    organizationScope?: ActorOrganizationScope;
  },
): Promise<ScopedPlacement> {
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: args.placementId,
      tenant_id: args.tenantId,
      ...(args.organizationScope
        ? attachmentOrganizationWhere(args.organizationScope)
        : {}),
    },
    select: {
      id: true,
      status: true,
      placement_version: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const organizationId = placement.students.organization_id;
  await assertPlacementCapability(
    grants,
    {
      tenantId: args.tenantId,
      actorId: args.actorId,
      organizationId,
      scope: args.capabilityScope,
    },
    args.capability,
  );
  return {
    id: placement.id,
    status: placement.status,
    placement_version: placement.placement_version,
    organizationId,
  };
}

/** The case owner must be staff of the placement's school: a human, never automation. */
export async function assertCaseOwnerIsStaff(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  ownerId: string,
): Promise<void> {
  const staff = await prisma.user_roles.findFirst({
    where: {
      user_id: ownerId,
      tenant_id: tenantId,
      OR: [{ organization_id: null }, { organization_id: organizationId }],
    },
    select: { id: true },
  });
  if (!staff) {
    throw new BadRequestException('The case owner is not staff of this school');
  }
}

/** A route is admissible only when the catalogue lists it for the case kind. */
export function assertRouteAllowed(
  kind: PlacementCaseKind,
  route: PlacementRecoveryRoute,
  operation: string,
): void {
  if (placementCaseFor(kind).recoveryRoutes.includes(route)) return;
  logPlacementDenial(operation, ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
  throw new DomainException(
    ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
    'This recovery route is not available for this case kind',
    { kind, route, allowed: [...placementCaseFor(kind).recoveryRoutes] },
  );
}

/** A typed refusal logged with the operation and code only. */
export function refuseCase(
  operation: string,
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): DomainException {
  logPlacementDenial(operation, code);
  return new DomainException(code, message, details);
}
