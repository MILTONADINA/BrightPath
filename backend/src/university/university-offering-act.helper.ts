/**
 * Feature 89 FR-021.9: the one way an offering or mapping act is written.
 * Writers of one tenant take turns on the course lock. Behind it the second
 * factor and the named grant are read again in the writing transaction, and the
 * request id is held with person, school, act and content. A refusal rolls back
 * and says so (`provenNoEffect`).
 */
import { ForbiddenException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { CourseDuty } from './university-course-catalogue.guard';
import { conflict } from './university-course-writer.helper';
import { refusal } from './university-structure-write.helper';

export interface OfferingActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly sessionId: string | null;
}

export const offeringActorOf = (req: RoleScopedRequest): OfferingActor => ({
  tenantId: requestTenantId(req),
  userId: requestGrantPrincipalId(req),
  sessionId:
    (req.user as { sessionId?: string } | undefined)?.sessionId ?? null,
});

export interface OfferingAct {
  readonly name: string;
  readonly duty: CourseDuty;
  readonly organizationId: string;
  readonly intentId: string;
  readonly content: readonly unknown[];
}

/** Runs `work` once per request id; it answers the id of the record written. */
export async function offeringAct(
  prisma: PrismaService,
  actor: OfferingActor,
  act: OfferingAct,
  work: (tx: Prisma.TransactionClient) => Promise<string>,
): Promise<string> {
  const lockKey = `university-structure:${actor.tenantId}`;
  const digest = createHash('sha256')
    .update(JSON.stringify(act.content))
    .digest('hex');
  try {
    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
        );
        const elevation = await loadSessionElevation(
          tx,
          actor.userId,
          actor.sessionId,
        );
        const held = await schoolsHolding(
          actor.tenantId,
          actor.userId,
          act.duty,
          new Date(),
          tx,
          elevation !== null,
        );
        if (!held.includes(act.organizationId))
          throw new ForbiddenException({
            code: ErrorCode.OPERATION_NOT_PERMITTED,
          });
        const prior = await tx.tertiary_offering_act_intents.findFirst({
          where: { tenant_id: actor.tenantId, intent_id: act.intentId },
        });
        if (prior) {
          if (
            prior.actor_id !== actor.userId ||
            prior.organization_id !== act.organizationId ||
            prior.act !== act.name ||
            prior.content_digest !== digest
          )
            throw conflict('INTENT_ID_REUSED', 'intent_id was already used');
          return prior.result_id;
        }
        const resultId = await work(tx);
        await tx.tertiary_offering_act_intents.create({
          data: {
            tenant_id: actor.tenantId,
            intent_id: act.intentId,
            actor_id: actor.userId,
            organization_id: act.organizationId,
            act: act.name,
            content_digest: digest,
            result_id: resultId,
          },
        });
        return resultId;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  } catch (error) {
    throw refusal(error);
  }
}
