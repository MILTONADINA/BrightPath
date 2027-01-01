import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CorrectResultDto } from './dto/university-exam-results.dto';
import {
  assertPolicyConfigured,
  assertPublishable,
} from './university-exam-results.helper';
import { writeCourseGradeEvidence } from './course-grade-evidence.helper';

const isUniqueConflict = (error: unknown): boolean =>
  (error as { code?: unknown })?.code === 'P2002';

/**
 * FR-017 immutable result publication and corrections. A version is written only
 * when the mark is the registration's latest, the policy is configured and every
 * required approval exists. A correction inserts a new superseding version and
 * never updates the prior one; publication never creates a retake decision.
 */
@Injectable()
export class UniversityExamResultsPublishService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    context: UniversityAuthorizationContext,
    markId: string,
    intentId: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.prisma.university_exam_result_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (replay) return replay;
    const mark = await this.prisma.university_exam_mark_entries.findFirst({
      where: { id: markId, tenant_id: tenantId },
      select: { id: true, registration_id: true },
    });
    if (!mark) {
      throw new NotFoundException('Exam mark not found for this tenant');
    }
    await this.assertLatestAndApproved(tenantId, mark.registration_id, markId);
    return this.writeVersion(tenantId, userId, {
      registrationId: mark.registration_id,
      markId,
      supersedesId: null,
      correction: null,
      intentId,
    });
  }

  async correct(
    context: UniversityAuthorizationContext,
    versionId: string,
    dto: CorrectResultDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.prisma.university_exam_result_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return replay;
    const prior = await this.prisma.university_exam_result_versions.findFirst({
      where: { id: versionId, tenant_id: tenantId },
      select: { id: true, registration_id: true },
    });
    if (!prior) {
      throw new NotFoundException('Result version not found for this tenant');
    }
    const mark = await this.prisma.university_exam_mark_entries.findFirst({
      where: { id: dto.mark_id, tenant_id: tenantId },
      select: { id: true, registration_id: true },
    });
    if (!mark || mark.registration_id !== prior.registration_id) {
      throw new NotFoundException('Replacement mark not found for this result');
    }
    await this.assertLatestAndApproved(
      tenantId,
      prior.registration_id,
      dto.mark_id,
    );
    return this.writeVersion(tenantId, userId, {
      registrationId: prior.registration_id,
      markId: dto.mark_id,
      supersedesId: prior.id,
      correction: {
        reason: dto.correction_reason,
        transcript: dto.transcript_source_ref,
        gpa: dto.gpa_source_ref,
      },
      intentId: dto.intent_id,
    });
  }

  /** Latest mark only, every required approval present, policy configured. */
  private async assertLatestAndApproved(
    tenantId: string,
    registrationId: string,
    markId: string,
  ): Promise<void> {
    const policy = await this.prisma.university_exam_grading_policies.findFirst(
      {
        where: { tenant_id: tenantId },
        orderBy: { policy_version: 'desc' },
      },
    );
    assertPolicyConfigured(policy);
    const latest = await this.prisma.university_exam_mark_entries.findFirst({
      where: { tenant_id: tenantId, registration_id: registrationId },
      orderBy: { mark_version: 'desc' },
      select: { id: true },
    });
    if (latest?.id !== markId) {
      throw new DomainException(
        ErrorCode.STATE_CONFLICT,
        'A newer mark exists for this registration; publish the latest mark',
      );
    }
    const approvals =
      await this.prisma.university_exam_result_approvals.findMany({
        where: { tenant_id: tenantId, mark_id: markId },
        select: { approval_kind: true },
        take: 10,
      });
    assertPublishable({
      policy,
      hasModeration: approvals.some((a) => a.approval_kind === 'moderation'),
      hasBoard: approvals.some((a) => a.approval_kind === 'board'),
    });
  }

  private writeVersion(
    tenantId: string,
    userId: string,
    args: {
      registrationId: string;
      markId: string;
      supersedesId: string | null;
      correction: { reason: string; transcript: string; gpa: string } | null;
      intentId: string;
    },
  ) {
    const { registrationId, markId, supersedesId, correction, intentId } = args;
    return this.prisma
      .$transaction(async (tx: Prisma.TransactionClient) => {
        const latest = await tx.university_exam_result_versions.findFirst({
          where: { tenant_id: tenantId, registration_id: registrationId },
          orderBy: { result_version: 'desc' },
          select: { result_version: true },
        });
        const version = await tx.university_exam_result_versions.create({
          data: {
            tenant_id: tenantId,
            registration_id: registrationId,
            result_version: (latest?.result_version ?? 0) + 1,
            mark_id: markId,
            supersedes_id: supersedesId,
            correction_reason: correction?.reason ?? null,
            transcript_source_ref: correction?.transcript ?? null,
            gpa_source_ref: correction?.gpa ?? null,
            published_by: userId,
            intent_id: intentId,
          },
        });
        await writeCourseGradeEvidence(tx, {
          tenantId,
          publisherId: userId,
          registrationId,
          markId,
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: supersedesId
              ? 'university.exam_result.corrected'
              : 'university.exam_result.published',
            severity: 'info',
            description: 'Immutable exam result version written',
            metadata: { result_version: version.result_version },
          },
        });
        return version;
      })
      .catch((error: unknown) => {
        if (isUniqueConflict(error)) {
          throw new DomainException(
            ErrorCode.STATE_CONFLICT,
            'This result is already published or already superseded',
          );
        }
        throw error;
      });
  }
}
