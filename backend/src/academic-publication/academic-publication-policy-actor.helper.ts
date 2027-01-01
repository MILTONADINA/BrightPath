import {
  type AcademicWriteAuthority,
  academicWriteAuthority,
} from './academic-write-authority.helper';
import { ForbiddenException } from '@nestjs/common';
import { resolveAttendanceScope } from '../attendance/attendance-organization-scope.helper';
import {
  schoolCapabilityGrants,
  grantSchools,
  grantsAt,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicPublicationRequest } from './academic-publication-actor.helper';

export interface AcademicPolicyActor extends AcademicWriteAuthority {
  actorId: string;
  tenantId: string;
  organizationId: string;
}

export function policyScope(actor: AcademicPolicyActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.organizationId };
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
  const actor = { actorId, tenantId, organizationId: scope.organizationId };
  return {
    ...actor,
    requireWriteGrant: academicWriteAuthority(
      actor,
      ['BP-ASSESSMENT-POLICY-001'],
      req.user.sessionId ?? null,
    ),
  };
}
