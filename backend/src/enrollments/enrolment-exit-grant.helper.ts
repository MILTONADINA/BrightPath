import { ForbiddenException } from '@nestjs/common';
import {
  grantSchools,
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import type { DomainPersistenceActor } from '../domain-persistence/domain-persistence-identity.helper';

export const WITHDRAWAL_CAPABILITY = 'BP-PROGRESSION-WITHDRAW-001' as const;

/** OWNER-GRANT-001: withdrawal authority is live school grants, never labels. */
export async function withdrawalGrantActor(
  prisma: SchoolCapabilityClient,
  actor: DomainPersistenceActor,
): Promise<DomainPersistenceActor> {
  const grants = await schoolCapabilityGrants(prisma, {
    tenantId: actor.tenantId,
    principalId: actor.actorId,
    capabilities: [WITHDRAWAL_CAPABILITY],
  });
  const organizationIds = grantSchools(grants);
  if (organizationIds.length === 0) {
    throw new ForbiddenException(
      'The capability for this operation is not granted.',
    );
  }
  return { ...actor, scope: { tenantWide: false, organizationIds } };
}
