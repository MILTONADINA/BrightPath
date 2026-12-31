import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { recordNotFound } from '../record-boundary-common.helper';
import type { DeliveryActor } from './report-card-delivery-governance.helper';

/** Shared `short` tier (SECURITY_SPEC 1.2): 5 per second. */
export const DELIVERY_WRITE_TIER = { short: { limit: 5, ttl: 1000 } };

/** Who is calling, from the session. A school is never taken from input. */
export type DeliveryCaller = Omit<DeliveryActor, 'organizationId'>;

export function deliveryCallerOf(req: RoleScopedRequest): DeliveryCaller {
  return {
    tenantId: requestTenantId(req),
    personId: requestActorId(req),
    scope: requestRoleScope(req),
  };
}

/**
 * The school of a stored record, only when the caller's scope covers it. A
 * missing record and another school's record give the same not-found answer.
 */
export function deliveryRecordActor<R extends { organization_id: string }>(
  caller: DeliveryCaller,
  record: R | null,
): { record: R; actor: DeliveryActor } {
  if (
    !record ||
    !scopeCoversOrganization(caller.scope, record.organization_id)
  ) {
    throw recordNotFound();
  }
  return {
    record,
    actor: { ...caller, organizationId: record.organization_id },
  };
}

/**
 * FR-046: with no record to name it, the one school of the caller's scope. A
 * group is not a school (ADR-006). Several schools are refused, never guessed.
 */
export async function deliveryOwnSchoolActor(
  prisma: Pick<PrismaService, 'organizations'>,
  caller: DeliveryCaller,
): Promise<DeliveryActor> {
  const { tenantId, scope } = caller;
  const schools = await prisma.organizations.findMany({
    where: {
      tenant_id: tenantId,
      type: { not: 'group' },
      ...(scope.tenantWide ? {} : { id: { in: scope.organizationIds } }),
    },
    select: { id: true },
    take: 2,
  });
  if (schools.length === 0) throw recordNotFound();
  if (schools.length > 1) {
    throw new ForbiddenException(
      'Several schools are in your scope; report-card delivery needs exactly one',
    );
  }
  return { ...caller, organizationId: schools[0].id };
}
