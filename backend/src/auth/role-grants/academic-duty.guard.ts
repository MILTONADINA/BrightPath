import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { secondFactorProven } from './session-second-factor';
import type { SchoolCapabilityRequest } from './school-capability.guard';

/** List-A BP ids are role capabilities, not issuable named capabilities.
 * Keep SchoolCapabilityGuard's leaf predicates and use the joined session
 * reader before idempotency can replay a result (feature 30 FR-072).
 */
@Injectable()
export class AcademicDutyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<SchoolCapabilityRequest>();
    if (!secondFactorProven(request)) {
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor before continuing.',
      );
    }
    return true;
  }
}
