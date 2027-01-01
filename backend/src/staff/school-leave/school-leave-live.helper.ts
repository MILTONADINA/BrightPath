import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import type { CapabilityHoldingClient } from '../../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../../auth/role-grants/school-capability-schools.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  isUniqueViolation,
  workLeaveError,
  type WorkLeaveActor,
} from '../work-leave/work-leave-access.helper';
import { actorOf } from '../work-leave/work-leave-deps.provider';

/** J097: the live read every governed leave write passes, and its intent store. */

export type SchoolLeaveCapability =
  | 'employment.leave.policy.draft'
  | 'employment.leave.policy.publish'
  | 'employment.leave.request'
  | 'employment.leave.decide';

export interface SchoolLeaveActor extends WorkLeaveActor {
  actingSchoolId: string;
  sessionId: string | null;
}

/** The person in the acting school; a support session or no school is refused. */
export function leaveActor(req: Request): SchoolLeaveActor {
  const actor = actorOf(req);
  if (actor.impersonated || !actor.actingSchoolId)
    throw workLeaveError(ErrorCode.WORK_LEAVE_CAPABILITY_NOT_GRANTED);
  const { sessionId } = req.user as { sessionId?: string | null };
  return {
    ...actor,
    actingSchoolId: actor.actingSchoolId,
    sessionId: sessionId ?? null,
  };
}

export async function assertHeld(
  db: CapabilityHoldingClient,
  actor: SchoolLeaveActor,
  capabilities: readonly SchoolLeaveCapability[],
  secondFactor: boolean,
): Promise<void> {
  for (const capability of capabilities) {
    const schools = await schoolsHolding(
      actor.tenantId,
      actor.actorUserId,
      capability,
      new Date(),
      db,
      secondFactor,
    );
    if (schools.includes(actor.actingSchoolId)) return;
  }
  throw workLeaveError(ErrorCode.WORK_LEAVE_CAPABILITY_NOT_GRANTED);
}

/** After the lock, in the writing transaction: factor and grant read again. */
export async function assertLive(
  tx: Prisma.TransactionClient,
  actor: SchoolLeaveActor,
  capability: SchoolLeaveCapability,
): Promise<void> {
  if (!(await loadSessionElevation(tx, actor.actorUserId, actor.sessionId)))
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor before saving this leave record.',
    );
  await assertHeld(tx, actor, [capability], true);
}

export interface Intent {
  intentId: string;
  act: string;
  digest: string;
  subjectId?: string;
  note?: string;
}

const reused = () =>
  new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'intent_id was already used with a different request',
  });

/** True when this person already did this act with this content, here. */
export async function intentDone(
  db: Prisma.TransactionClient | PrismaService,
  actor: SchoolLeaveActor,
  intent: Intent,
): Promise<boolean> {
  const row = await db.leave_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intent.intentId },
  });
  if (!row) return false;
  if (
    row.actor_user_id !== actor.actorUserId ||
    row.organization_id !== actor.actingSchoolId ||
    row.act !== intent.act ||
    row.request_digest !== intent.digest
  )
    throw reused();
  return true;
}

/** Written in the act's own transaction; a concurrent twin is refused. */
export async function recordIntent(
  tx: Prisma.TransactionClient,
  actor: SchoolLeaveActor,
  intent: Intent,
): Promise<void> {
  if (await intentDone(tx, actor, intent)) throw reused();
  try {
    await tx.leave_intents.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: actor.actingSchoolId,
        actor_user_id: actor.actorUserId,
        intent_id: intent.intentId,
        act: intent.act,
        request_digest: intent.digest,
        subject_id: intent.subjectId ?? null,
        note: intent.note ?? null,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw reused();
    throw error;
  }
}
