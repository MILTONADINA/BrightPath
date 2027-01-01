import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import type { InstitutionSetupCapability } from '../common/capabilities/institution-model-setup.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import type { InstitutionSetupAuthority } from './organization-institutions-authority';
import type { SetupActor } from './organization-institutions-scope.helper';

/**
 * One draft or publication at a time per school, and the live grant with this
 * session's second factor read again once the lock is held: the request's
 * snapshot is not proof after a wait. A refusal here wrote nothing.
 */
export function lockSchoolAndAssertDuty(
  tx: Prisma.TransactionClient,
  authority: InstitutionSetupAuthority,
  actor: SetupActor,
  capability: InstitutionSetupCapability,
  organizationId: string,
): Promise<void> {
  return beforeWrite(async () => {
    await tx.$queryRaw`
      SELECT id FROM public.organizations
       WHERE id = ${organizationId}::uuid AND tenant_id = ${actor.tenantId}::uuid
         FOR NO KEY UPDATE`;
    const elevation = await loadSessionElevation(
      tx,
      actor.userId,
      actor.sessionId ?? null,
    );
    await authority.assert(
      { ...actor, secondFactorProven: elevation !== null },
      capability,
      organizationId,
      tx,
    );
  });
}

/** The live grant: any one of these capabilities at the school. */
export async function assertAny(
  authority: InstitutionSetupAuthority,
  actor: SetupActor,
  organizationId: string,
  first: InstitutionSetupCapability,
  others: InstitutionSetupCapability[],
): Promise<void> {
  try {
    await authority.assert(actor, first, organizationId);
  } catch (error) {
    const [next, ...rest] = others;
    if (!next) throw error;
    await assertAny(authority, actor, organizationId, next, rest);
  }
}
