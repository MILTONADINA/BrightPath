import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { TimetableVersionExceptionDto } from './dto/timetable-version.dto';
import { runTimetableValidation } from './timetable-version-draft.helper';
import {
  exceptionByIntent,
  writeException,
  type TimetableExceptionView,
} from './timetable-version-exception.helper';
import {
  requireTimetablePolicy,
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';

const refuse = (type: string, message: string) =>
  new DomainException(ErrorCode.TIMETABLE_VALIDATION_FAILED, message, {
    errors: [{ type }],
  });

/**
 * Reasoned clash exceptions (FR-003, FR-004). NestJS decides: the policy must allow
 * exceptions, the overlap must really exist in the draft, and the exception binds the
 * policy and accommodation version it was drafted under. A client calendar edit or
 * role title never grants one; a policy change makes it stale (TIMETABLE.POLICY_STALE).
 */
@Injectable()
export class TimetableVersionExceptionService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    draftId: string,
    dto: TimetableVersionExceptionDto,
  ): Promise<TimetableExceptionView> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        const replay = await exceptionByIntent(
          this.prisma,
          actorId,
          tenantId,
          org,
          draftId,
          dto,
        );
        if (replay) return replay;
        const draft = await this.prisma.timetable_versions.findFirst({
          where: {
            id: draftId,
            tenant_id: tenantId,
            organization_id: org,
            state: { in: ['draft', 'validated'] },
          },
          select: { policy_version_id: true },
        });
        if (!draft) {
          throw new DomainException(
            ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
            'Timetable draft not found',
          );
        }
        const policy = await requireTimetablePolicy(this.prisma, tenantId, org);
        if (
          draft.policy_version_id !== policy.id ||
          dto.accommodation_version !== policy.accommodation_version
        ) {
          throw new DomainException(
            ErrorCode.TIMETABLE_POLICY_STALE,
            'The offering or accommodation policy changed after this exception was drafted',
            {
              current_policy_version_id: policy.id,
              current_accommodation_version: policy.accommodation_version,
            },
          );
        }
        if (policy.collision_rule !== 'exception_allowed') {
          throw refuse(
            'exceptions_not_allowed',
            'The scheduling policy does not allow clash exceptions',
          );
        }
        const expires = new Date(dto.expires_at);
        if (dto.slot_no_a >= dto.slot_no_b || expires.getTime() <= Date.now()) {
          throw refuse(
            'exception_invalid',
            'The exception needs ordered slots and a future expiry',
          );
        }
        const report = await runTimetableValidation(
          this.prisma,
          tenantId,
          org,
          draftId,
          await resolveTenantTimezone(this.prisma, tenantId),
        );
        const real = report.some(
          (e) =>
            e.type === 'class_collision' &&
            e.slot_no === dto.slot_no_a &&
            e.other_slot_no === dto.slot_no_b &&
            e.resource_id === dto.cohort_id,
        );
        if (!real) {
          throw refuse(
            'no_collision',
            'There is no overlap between these slots to excuse',
          );
        }
        return writeException(this.prisma, {
          actorId,
          tenantId,
          org,
          draftId,
          policyId: policy.id,
          expires,
          dto,
        });
      },
    );
  }
}
