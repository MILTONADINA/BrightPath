import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { ElevatedCapability } from '../tenancy-lifecycle/session-elevation-step-up.adapter';

/** The session step-up, asked for one of the two membership duties. */
export interface DutyStepUp {
  hasFreshElevation(
    actorUserId: string,
    capability: ElevatedCapability,
    request?: Request,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** A write also needs a fresh step-up; asked before anything is written. */
export async function requireStepUp(
  stepUp: DutyStepUp,
  actorId: string,
  duty: ElevatedCapability,
  request: Request | undefined,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (await stepUp.hasFreshElevation(actorId, duty, request, tx)) return;
  throw new StepUpRefusal(
    ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
    'Confirm your identity again to do this.',
  );
}
