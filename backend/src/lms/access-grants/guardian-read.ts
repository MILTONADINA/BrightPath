import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { sameLmsId } from '../lms-canonical-id';
import {
  accessScope,
  canonical,
  unavailable,
  type AccessActor,
  type AccessAdmissionPort,
} from './access-governance';
import { activeDecision, receiptTarget } from './decision-receipt';
import {
  assertGuardianContext,
  guardianChain,
  type GuardianTarget,
} from './guardian-context';

/** Must replace, not widen, legacy reads; never union the old and new grants. */
export async function authorizeGuardian(
  prisma: PrismaService,
  admission: AccessAdmissionPort,
  actor: AccessActor,
  target: GuardianTarget,
  now: Date,
) {
  if (!sameLmsId(actor.userId, target.guardianUserId))
    unavailable('LMS.ACCESS.GUARDIAN_SCOPE_DENIED');
  if (!(await admission.isAdmitted(actor, 'lms.access.guardian.read')))
    unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
  return prisma.$transaction(
    async (tx) => {
      if (!(await admission.isAdmitted(actor, 'lms.access.guardian.read', tx)))
        unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
      const row = await tx.lms_guardian_grant_decisions.findFirst({
        where: { ...accessScope(actor), chain_id: guardianChain(target) },
        orderBy: { version_no: 'desc' },
      });
      if (
        !row ||
        !row.record_ref ||
        !activeDecision(row, now) ||
        canonical(receiptTarget(row.request)) !== canonical(target)
      )
        unavailable('LMS.ACCESS.GRANT_NOT_ACTIVE');
      const grant = await tx.lms_material_guardian_grants.findFirst({
        where: {
          ...accessScope(actor),
          id: row.record_ref,
          revoked_at: null,
        },
      });
      if (!grant) unavailable('LMS.ACCESS.GRANT_NOT_ACTIVE');
      await assertGuardianContext(tx, actor, target);
      return { projection: target.projection, decisionId: row.id };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
