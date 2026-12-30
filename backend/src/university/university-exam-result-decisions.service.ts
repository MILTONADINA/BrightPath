import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RecordResultDecisionDto } from './dto/university-exam-results.dto';

const isUniqueConflict = (error: unknown): boolean =>
  (error as { code?: unknown })?.code === 'P2002';

/**
 * FR-017 supplementary, retake and deferred decisions. Each decision is its own
 * row with reason, notice and an open appeal state. A decision binds the current
 * result version only: a superseded version refuses new decisions. Nothing here
 * schedules a retake; the decision is recorded for a person to act on.
 */
@Injectable()
export class UniversityExamResultDecisionsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordDecision(
    context: UniversityAuthorizationContext,
    versionId: string,
    dto: RecordResultDecisionDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.prisma.university_exam_result_decisions.findFirst(
      {
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      },
    );
    if (replay) return replay;
    const version = await this.prisma.university_exam_result_versions.findFirst(
      {
        where: { id: versionId, tenant_id: tenantId },
        select: { id: true, registration_id: true },
      },
    );
    if (!version) {
      throw new NotFoundException('Result version not found for this tenant');
    }
    const superseded =
      await this.prisma.university_exam_result_versions.findFirst({
        where: { tenant_id: tenantId, supersedes_id: versionId },
        select: { id: true },
      });
    if (superseded) {
      throw new DomainException(
        ErrorCode.STATE_CONFLICT,
        'This result version is superseded; decide on the current version',
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const decision = await tx.university_exam_result_decisions.create({
          data: {
            tenant_id: tenantId,
            registration_id: version.registration_id,
            result_version_id: versionId,
            decision_kind: dto.decision_kind,
            reason: dto.reason.trim(),
            notice_ref: dto.notice_ref,
            appeal_status: 'open',
            actor_user_id: userId,
            intent_id: dto.intent_id,
          },
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: `university.exam_result.${dto.decision_kind}_decided`,
            severity: 'info',
            description: 'Result decision recorded',
            metadata: { decision_kind: dto.decision_kind },
          },
        });
        return decision;
      });
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new DomainException(
          ErrorCode.STATE_CONFLICT,
          'intent_id was already used for another decision',
        );
      }
      throw error;
    }
  }
}
