import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { RoleScopedRequest } from '../auth/roles.guard';

/** Before interceptors, including any replay. A nomination alone is not proof. */
@Injectable()
export class GuardianReviewProofGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    if (!sessionFactorProven(requestGrantPrincipalId(req))) {
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your identity to review guardian access.',
      );
    }
    return true;
  }
}
