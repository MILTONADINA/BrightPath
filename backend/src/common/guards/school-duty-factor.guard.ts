import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { secondFactorProven } from '../../auth/role-grants/session-second-factor';
import { ErrorCode } from '../errors/error-codes';
import { StepUpRefusal } from '../errors/step-up-refusal.exception';

/** Require the current session's live proof before the replay interceptor. */
@Injectable()
export class SchoolDutyFactorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      user?: { sub?: string; actorSub?: string };
    }>();
    if (!secondFactorProven(request))
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor before saving this school record.',
      );
    return true;
  }
}
