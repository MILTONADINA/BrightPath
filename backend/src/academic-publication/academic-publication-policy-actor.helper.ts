import { ForbiddenException } from '@nestjs/common';
import { resolveAttendanceScope } from '../attendance/attendance-organization-scope.helper';
import {
  schoolCapabilityGrants,
  grantSchools,
  grantsAt,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicPublicationRequest } from './academic-publication-actor.helper';

export interface AcademicPolicyActor {
  actorId: string;
  tenantId: string;
  organizationId: string;
}

export function policyScope(actor: AcademicPolicyActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.organizationId };
}

export async function requirePolicyGrant(
  tx: SchoolCapabilityClient,
  actor: AcademicPolicyActor,
) {
  const grants = await schoolCapabilityGrants(tx, {
    tenantId: actor.tenantId,
    principalId: actor.actorId,
    capabilities: ['BP-ASSESSMENT-POLICY-001'],
  });
  if (!grantsAt(grants, actor.organizationId).length)
    throw new ForbiddenException('Policy capability not granted');
}

/** Resolve the school from current grants and the server-owned profile only. */
export async function admitAcademicPolicy(
  prisma: PrismaService,
  req: AcademicPublicationRequest,
): Promise<AcademicPolicyActor> {
  const actorId = requestGrantPrincipalId(req);
  const tenantId = requestTenantId(req);
  const grants = await schoolCapabilityGrants(prisma, {
    tenantId,
    principalId: actorId,
    capabilities: ['BP-ASSESSMENT-POLICY-001'],
  });
  if (grants.length === 0)
    throw new ForbiddenException('Policy capability not granted');
  const scope = await resolveAttendanceScope(
    prisma,
    actorId,
    'A tenant is required for academic policy',
    { tenantWide: false, organizationIds: grantSchools(grants) },
  );
  if (
    scope.tenantId !== tenantId ||
    !grantsAt(grants, scope.organizationId).length
  ) {
    throw new ForbiddenException('Policy capability not granted');
  }
  return { actorId, tenantId, organizationId: scope.organizationId };
}
