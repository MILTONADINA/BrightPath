import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ElevatedCapability } from '../tenancy-lifecycle/session-elevation-step-up.adapter';

/** The session step-up, asked for one of the two membership duties. */
export interface DutyStepUp {
  hasFreshElevation(
    actorUserId: string,
    capability: ElevatedCapability,
    request?: Request,
  ): Promise<boolean>;
}

/** A write also needs a fresh step-up of the acting session. */
export async function requireStepUp(
  stepUp: DutyStepUp,
  actorId: string,
  duty: ElevatedCapability,
  request: Request | undefined,
): Promise<void> {
  if (await stepUp.hasFreshElevation(actorId, duty, request)) return;
  throw new DomainException(
    ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
    'Confirm your identity again to do this.',
  );
}
