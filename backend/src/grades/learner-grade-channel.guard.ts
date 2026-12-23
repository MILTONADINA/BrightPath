import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isLearnerOnly } from './grades-learner-visibility.helper';
import {
  studentIdsOf,
  zeroRoleStaffProof,
} from '../common/guards/zero-role-staff-proof';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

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
  constructor(@Optional() private readonly prisma?: PrismaService) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      user?: { sub?: string; tenant_id?: string };
      authorizedRoles?: string[];
      userRoles?: string[];
      params?: Record<string, string>;
      query?: Record<string, unknown>;
      body?: Record<string, unknown>;
    }>();
    const roles = req.authorizedRoles ?? req.userRoles ?? [];
    if (isLearnerOnly(roles)) {
      throw learnerGradeChannelRefusal();
    }
    // Feature 21 FR-009.a: no role is not staff. Only proven staff pass.
    if (roles.length === 0 && req.user?.sub) {
      return this.provenStaff(req.user.sub, req.user.tenant_id, req);
    }
    return true;
  }

  private async provenStaff(
    userId: string,
    tenantId: string | undefined,
    req: Parameters<typeof studentIdsOf>[0] &
      Parameters<typeof isImpersonatedRequest>[0],
  ): Promise<boolean> {
    const proven =
      !isImpersonatedRequest(req) &&
      this.prisma !== undefined &&
      (await zeroRoleStaffProof(
        this.prisma,
        { tenantId, userId },
        studentIdsOf(req),
      ));
    if (!proven) throw learnerGradeChannelRefusal();
    return true;
  }
}
