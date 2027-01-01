import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ApplicationRow } from './recruitment-application-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import { decideSubmission } from './recruitment-policy.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * The application this submission intent already made, or null. Only its own
 * author with the same content is answered.
 */
export async function priorSubmission(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  intentId: string,
  digest: string,
): Promise<ApplicationRow | null> {
  const prior = await tx.recruitment_application_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
    select: {
      intent_id: true,
      digest: true,
      application_id: true,
      actor_user_id: true,
    },
  });
  if (!prior) return null;
  const replay = decideSubmission({
    intentId,
    digest,
    prior: [
      {
        intentId: prior.intent_id,
        digest: prior.digest,
        applicationId: prior.application_id,
      },
    ],
    contactMatchCount: 0,
  });
  if (replay.kind !== 'replay' || prior.actor_user_id !== actor.userId) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_APPLICATION_REPLAY_MISMATCH,
      'This intent was already used for a different application',
    );
  }
  return reloadApplication(tx, actor, replay.applicationId);
}
