import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isLearnerOnly } from './grades-learner-visibility.helper';

const logger = new Logger('LearnerGradeChannelClosedGuard');

/**
 * F-1 containment (feature 01 FR-014, O-01-2, line 304). The legacy
 * `grades.verified_at` fact is approval evidence only, never a publication
 * fact, and the academic-publication model publishes to AUTHORIZED_STAFF only:
 * no learner or guardian sees a grade through BrightPath in the first profile.
 * So a learner-only session (parent/student roles only, which is also how a
 * payer reaches these routes) is refused here, before any read.
 *
 * The refusal is the same for the caller's own learner, another learner, a
 * sibling-school learner and another tenant's learner, and it runs before
 * ParentChildGuard (list it first in `@UseGuards`), so it is not an existence
 * oracle. A session holding a staff role is unchanged.
 */
export function learnerGradeChannelRefusal(): DomainException {
  logger.warn('learner_grade_channel_closed');
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted.',
  );
}

@Injectable()
export class LearnerGradeChannelClosedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{
      authorizedRoles?: string[];
      userRoles?: string[];
    }>();
    if (isLearnerOnly(req.authorizedRoles ?? req.userRoles)) {
      throw learnerGradeChannelRefusal();
    }
    return true;
  }
}
