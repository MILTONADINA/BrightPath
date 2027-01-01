import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopedApplicationWhere,
  type ApplicationRow,
} from './recruitment-application-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/** Tenant- and school-scoped reload; out of scope or missing answers 404 without disclosure. */
export async function reloadApplication(
  db: Pick<Prisma.TransactionClient, 'recruitment_applications'>,
  actor: RequisitionActor,
  id: string,
): Promise<ApplicationRow> {
  const row = await db.recruitment_applications.findFirst({
    where: scopedApplicationWhere(actor, id),
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Application not found',
    );
  }
  return row;
}

/**
 * Race loser path: a concurrent request with the same intent won the unique
 * intent row. Returns the winner's application when the digest matches; a
 * different request under the same intent is a replay mismatch.
 */
export async function replayApplicationIntent(
  db: Pick<
    Prisma.TransactionClient,
    'recruitment_application_intents' | 'recruitment_applications'
  >,
  actor: RequisitionActor,
  intentId: string,
  digest: string,
): Promise<ApplicationRow> {
  const prior = await db.recruitment_application_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
    select: { digest: true, application_id: true, actor_user_id: true },
  });
  if (!prior) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'The application changed while it was being written',
    );
  }
  if (prior.actor_user_id !== actor.userId) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  if (prior.digest !== digest) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_APPLICATION_REPLAY_MISMATCH,
      'This intent was already used for a different application',
    );
  }
  return reloadApplication(db, actor, prior.application_id);
}
