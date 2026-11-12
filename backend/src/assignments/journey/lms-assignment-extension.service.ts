import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import {
  assertJourneyStaffAuthority,
  assertSameIntent,
  enrolledInClassWhere,
  isUniqueViolation,
  journeyDigest,
  journeyNotFound,
  resolveJourneyAssignment,
} from '../lms-assignment-journey.helper';
import { resolveScopedAttempt } from './lms-assignment-result.helper';
import { resolveEffectiveAssessmentPolicy } from './lms-assignment-lateness.policy';
import { journeyAuditInTx } from './lms-assignment-journey-audit.helper';
import {
  LmsAssignmentJourneyExtensionDto,
  LmsAssignmentJourneyLatenessReviewDto,
} from '../dto/lms-assignment-journey.dto';

/**
 * US-64.4 / FR-011 / FR-012 / FR-014: extension facts and typed lateness review. Both append
 * new versions; nothing here changes a mark or writes a penalty or misconduct label.
 */
@Injectable()
export class LmsAssignmentExtensionService {
  constructor(private readonly prisma: PrismaService) {}

  async grant(tenantId: string, actorId: string, assignmentId: string, dto: LmsAssignmentJourneyExtensionDto) {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    await assertJourneyStaffAuthority(this.prisma, scope, actorId, LMS_JOURNEY_CAPABILITY.EXTEND);
    const dueAt = new Date(dto.dueInstant);
    const digest = journeyDigest({
      op: LMS_JOURNEY_OPERATION.GRANT_EXTENSION,
      tenantId,
      organizationId: scope.organizationId,
      assignmentId,
      actorId,
      studentRef: dto.studentRef,
      dueAt,
      reasonCode: dto.reasonCode,
    });
    const replay = await this.replayExtension(tenantId, dto.intent_id, digest);
    if (replay) return replay;
    const student = await this.prisma.students.findFirst({
      where: { ...enrolledInClassWhere(scope), id: dto.studentRef },
      select: { id: true },
    });
    if (!student) throw journeyNotFound();
    const latest = await this.prisma.assignment_extensions.findFirst({
      where: { tenant_id: tenantId, organization_id: scope.organizationId, assignment_id: assignmentId, student_id: student.id },
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    });
    const versionNo = (latest?.version_no ?? 0) + 1;
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.assignment_extensions.create({
          data: {
            tenant_id: tenantId,
            organization_id: scope.organizationId,
            assignment_id: assignmentId,
            student_id: student.id,
            due_at: dueAt,
            reason_code: dto.reasonCode,
            granted_by: actorId,
            version_no: versionNo,
            intent_id: dto.intent_id,
            effect_digest: digest,
          },
          select: { id: true, version_no: true, due_at: true },
        });
        await journeyAuditInTx(tx, {
          tenantId,
          organizationId: scope.organizationId,
          actorId,
          action: 'LMS_ASSIGNMENT_GRANT_EXTENSION',
          resourceType: 'assignment_extension',
          resourceId: created.id,
          changes: { version_no: created.version_no, reason_code: dto.reasonCode },
        });
        return created;
      });
      return { replayed: false, body: extensionBody(row) };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replayExtension(tenantId, dto.intent_id, digest);
      if (raced) return raced;
      throw new DomainException(ErrorCode.LMS_ASSIGNMENT_STALE_VERSION, 'A concurrent extension won; reload.');
    }
  }

  private async replayExtension(tenantId: string, intentId: string, digest: string) {
    const prior = await this.prisma.assignment_extensions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: { id: true, version_no: true, due_at: true, effect_digest: true },
    });
    if (!prior) return null;
    assertSameIntent(prior.effect_digest, digest);
    return { replayed: true, body: extensionBody(prior) };
  }

  /**
   * FR-012: a typed outcome appends a new fact version and keeps the original. APPLY_POLICY
   * needs an approved effective-dated policy, which does not exist yet, so it is refused.
   */
  async review(tenantId: string, actorId: string, attemptId: string, dto: LmsAssignmentJourneyLatenessReviewDto) {
    const { scope } = await resolveScopedAttempt(this.prisma, tenantId, attemptId);
    await assertJourneyStaffAuthority(this.prisma, scope, actorId, LMS_JOURNEY_CAPABILITY.LATENESS_REVIEW);
    const where = { tenant_id: tenantId, organization_id: scope.organizationId, attempt_id: attemptId };
    const latest = await this.prisma.assignment_lateness_facts.findFirst({
      where,
      orderBy: { fact_version: 'desc' },
    });
    if (!latest) throw journeyNotFound();
    const isReplay =
      latest.fact_version === dto.factVersion + 1 &&
      latest.review_state === 'REVIEWED' &&
      latest.review_outcome === dto.outcome &&
      latest.reason_code === dto.reasonCode &&
      latest.decided_by === actorId;
    if (isReplay) return { replayed: true, body: factBody(latest) };
    if (latest.fact_version !== dto.factVersion || latest.review_state !== 'OPEN') {
      throw new DomainException(ErrorCode.LMS_ASSIGNMENT_REVIEW_NOT_OPEN, 'This lateness fact is not open for review.');
    }
    if (dto.outcome === 'APPLY_POLICY' && !resolveEffectiveAssessmentPolicy(scope, new Date())) {
      throw new DomainException(ErrorCode.LMS_ASSIGNMENT_POLICY_REQUIRED, 'No approved assessment policy is in force.');
    }
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.assignment_lateness_facts.create({
          data: {
            ...where,
            fact_version: latest.fact_version + 1,
            receipt_at: latest.receipt_at,
            school_local_receipt: latest.school_local_receipt,
            version_id: latest.version_id,
            extension_version: latest.extension_version,
            classification: latest.classification,
            review_state: 'REVIEWED',
            review_outcome: dto.outcome,
            reason_code: dto.reasonCode,
            decided_by: actorId,
          },
        });
        await journeyAuditInTx(tx, {
          tenantId,
          organizationId: scope.organizationId,
          actorId,
          action: 'LMS_ASSIGNMENT_REVIEW_LATENESS',
          resourceType: 'assignment_lateness_fact',
          resourceId: created.id,
          changes: { fact_version: created.fact_version, outcome: dto.outcome },
        });
        return created;
      });
      return { replayed: false, body: factBody(row) };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new DomainException(ErrorCode.LMS_ASSIGNMENT_REVIEW_NOT_OPEN, 'A concurrent review won; reload.');
    }
  }
}

function extensionBody(row: { id: string; version_no: number; due_at: Date }) {
  return { extensionId: row.id, version: row.version_no, dueAt: row.due_at.toISOString() };
}

function factBody(row: {
  fact_version: number;
  classification: string;
  review_state: string;
  review_outcome: string | null;
}) {
  return {
    factVersion: row.fact_version,
    classification: row.classification,
    reviewState: row.review_state,
    reviewOutcome: row.review_outcome,
  };
}
