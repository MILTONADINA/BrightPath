import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ConfigureGradingPolicyDto,
  ApproveResultMarkDto,
} from './dto/university-exam-results.dto';
import { assertNoReviewerConflict } from './university-exam-conflict.helper';
import {
  ApprovalKind,
  assertApprovalSeparation,
  assertPolicyConfigured,
} from './university-exam-results.helper';

const isUniqueConflict = (error: unknown): boolean =>
  (error as { code?: unknown })?.code === 'P2002';

/**
 * FR-017 grading policy versions and mark approvals. A policy has no default: an
 * approval refuses until a version is configured. A grader never approves their
 * own mark; the board approver may not be the moderator when separation is
 * required. Refused approvals are audited and the refusal is typed.
 */
@Injectable()
export class UniversityExamResultsService {
  constructor(private readonly prisma: PrismaService) {}

  async configurePolicy(
    context: UniversityAuthorizationContext,
    dto: ConfigureGradingPolicyDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    if (!dto.board_approval_required) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Board approval cannot be switched off; results always require it',
      );
    }
    const replay = await this.prisma.university_exam_grading_policies.findFirst(
      {
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      },
    );
    if (replay) return replay;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.university_exam_grading_policies.findFirst({
          where: { tenant_id: tenantId },
          orderBy: { policy_version: 'desc' },
          select: { policy_version: true },
        });
        if ((latest?.policy_version ?? 0) + 1 !== dto.policy_version) {
          throw new DomainException(
            ErrorCode.STATE_CONFLICT,
            'Policy version must be the next version in sequence',
          );
        }
        const policy = await tx.university_exam_grading_policies.create({
          data: {
            tenant_id: tenantId,
            policy_version: dto.policy_version,
            moderation_required: dto.moderation_required,
            board_approval_required: dto.board_approval_required,
            separation_required: dto.separation_required,
            pass_mark: dto.pass_mark ?? null,
            intent_id: dto.intent_id,
            configured_by: userId,
          },
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: 'university.exam_grading_policy.configured',
            severity: 'info',
            description: 'Grading policy version configured',
            metadata: { policy_version: dto.policy_version },
          },
        });
        return policy;
      });
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new DomainException(
          ErrorCode.STATE_CONFLICT,
          'Grading policy changed concurrently; re-read and retry',
        );
      }
      throw error;
    }
  }
  async approveMark(
    context: UniversityAuthorizationContext,
    markId: string,
    kind: ApprovalKind,
    dto: ApproveResultMarkDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.prisma.university_exam_result_approvals.findFirst(
      {
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      },
    );
    if (replay) return replay;
    const policy = await this.prisma.university_exam_grading_policies.findFirst(
      {
        where: { tenant_id: tenantId },
        orderBy: { policy_version: 'desc' },
      },
    );
    assertPolicyConfigured(policy);
    const mark = await this.prisma.university_exam_mark_entries.findFirst({
      where: { id: markId, tenant_id: tenantId },
      select: { id: true, grader_user_id: true, registration_id: true },
    });
    if (!mark) {
      throw new NotFoundException('Exam mark not found for this tenant');
    }
    await assertNoReviewerConflict(
      this.prisma,
      tenantId,
      mark.registration_id,
      userId,
    );
    const moderation =
      await this.prisma.university_exam_result_approvals.findFirst({
        where: {
          tenant_id: tenantId,
          mark_id: markId,
          approval_kind: 'moderation',
        },
        select: { actor_user_id: true },
      });
    if (kind === 'board' && !moderation) {
      throw new DomainException(
        ErrorCode.STATE_CONFLICT,
        'NOT_MODERATED: board approval needs a moderation approval first',
      );
    }
    try {
      assertApprovalSeparation({
        kind,
        actorUserId: userId,
        graderUserId: mark.grader_user_id,
        moderatorUserId: moderation?.actor_user_id ?? null,
        policy,
      });
    } catch (error) {
      await this.prisma.security_audit_log.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          event_type: 'university.exam_mark.approval_refused',
          severity: 'warning',
          description: 'Separation of duties refused a result approval',
          metadata: { approval_kind: kind },
        },
      });
      throw error;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const approval = await tx.university_exam_result_approvals.create({
          data: {
            tenant_id: tenantId,
            mark_id: markId,
            approval_kind: kind,
            actor_user_id: userId,
            conflict_check: dto.conflict_check,
            intent_id: dto.intent_id,
          },
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: `university.exam_mark.${kind}_approved`,
            severity: 'info',
            description: 'Result mark approval recorded',
            metadata: { approval_kind: kind },
          },
        });
        return approval;
      });
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new DomainException(
          ErrorCode.STATE_CONFLICT,
          'This mark already has that approval',
        );
      }
      throw error;
    }
  }
}
