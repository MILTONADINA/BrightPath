import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isPrivilegedAssessmentRole,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import { assertAssessmentReadable } from '../assessments/assessment-read.helper';
import {
  assertAssessmentStatusEdge,
  predecessorsOf,
} from '../assessments/assessment-status-graph';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { assertHodAuthorityAudited } from './hod-department-guard';
import { assertAssessmentReviewable } from '../hod/grade-review-target.helper';
import {
  GRADE_PUBLISH_CAPABILITIES,
  gradeStatusEdgeCapabilities,
} from '../hod/hod-grade-verify-capability.helper';
import { transitionAssessmentWithGradeLock } from './grades-assessment-transition.helper';

/** Release stamps verified_by and publishes: approve AND publish. */
const RELEASE = GRADE_PUBLISH_CAPABILITIES;
const suppliedCaller = (userId: string, roles?: string[]) =>
  roles === undefined ? undefined : { userId, roles };

@Injectable()
export class GradesAssessmentsWorkflowService {
  constructor(
    private prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async ensureExists(
    id: string,
    tenantId: string,
    caller?: AssessmentCaller,
  ) {
    if (caller) {
      await assertAssessmentReadable(this.prisma, id, tenantId, caller);
    }
    const found = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!found)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Assessment ${id} not found`,
        { assessmentId: id },
      );
    return found;
  }

  /** CAS: flip to `to` only from `from`; a concurrent flip -> 409. */
  private async transition(
    id: string,
    tenantId: string,
    from: (string | null)[],
    to: string,
    releasedBy?: string,
  ) {
    return transitionAssessmentWithGradeLock(this.prisma, {
      id,
      tenantId,
      from,
      to,
      releasedBy,
    });
  }

  async updateAssessmentStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    const current = await this.ensureExists(id, tenantId, caller);
    // Approval graph (INV-AUTHZ-023), shared with the assessments generic
    // transition: role gate, then the edge check, before any write.
    assertAssessmentStatusEdge({
      current: current.status,
      target: status,
      privileged: !caller || isPrivilegedAssessmentRole(caller.roles),
    });
    // A review edge needs the grant, exactly like verify-hod/reject below; the
    // edge into `released` needs approve AND publish, exactly like release.
    const capabilities = gradeStatusEdgeCapabilities(current.status, status);
    if (caller && capabilities) {
      await assertAssessmentReviewable(this.prisma, tenantId, id, caller, {
        capabilities,
      });
    }
    // R76: generic status twin of assessment-status-transition.ts — a plain HOD
    // reaching verified/released here must be dept-bound too (else bypassable).
    if (caller && (status === 'verified' || status === 'released')) {
      await assertHodAuthorityAudited(this.prisma, this.audit, {
        userId: caller.userId,
        tenantId,
        assessmentId: id,
        roles: caller.roles,
        action: `status-${status}`,
      });
    }
    // The CAS keys on the stored source status exactly, NULL included
    // (INV-AUTHZ-023 compare-and-set on the source state).
    return this.transition(
      id,
      tenantId,
      [current.status],
      status,
      caller?.userId,
    );
  }

  async verifyAssessmentAsHOD(
    id: string,
    approved: boolean,
    _notes: string,
    userId: string,
    tenantId: string,
    roles?: string[],
  ) {
    await this.authorizeReview(id, userId, tenantId, roles, 'verify-hod');
    // Approve → verified, reject → draft, only from predecessorsOf('verified').
    return this.transition(
      id,
      tenantId,
      predecessorsOf('verified'),
      approved ? 'verified' : 'draft',
    );
  }

  /** The grant first (one 404 for "not yours" and "not there"), then read
   *  scope, then the R75 HOD binding. Release passes RELEASE. */
  private async authorizeReview(
    id: string,
    userId: string,
    tenantId: string,
    roles: string[] | undefined,
    action: string,
    capabilities?: readonly RoleCapability[],
  ) {
    await assertAssessmentReviewable(
      this.prisma,
      tenantId,
      id,
      { userId },
      { capabilities },
    );
    await this.ensureExists(id, tenantId, suppliedCaller(userId, roles));
    return assertHodAuthorityAudited(this.prisma, this.audit, {
      userId,
      tenantId,
      assessmentId: id,
      roles,
      action,
    });
  }

  async verifyAssessmentAsExamOfficer(
    id: string,
    approved: boolean,
    _notes: string,
    userId: string,
    tenantId: string,
    roles?: string[],
  ) {
    // verified→released: the same approve-and-publish act as release, and
    // authorized the same way even when nothing is written.
    if (approved) return this.releaseGrades(id, tenantId, userId, roles);
    await this.authorizeReview(id, userId, tenantId, roles, 'release', RELEASE);
    return null;
  }

  async releaseGrades(
    id: string,
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    await this.authorizeReview(id, userId, tenantId, roles, 'release', RELEASE);
    const from = predecessorsOf('released');
    return this.transition(id, tenantId, from, 'released', userId);
  }

  async rejectAssessment(
    id: string,
    _reason: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    if (userId)
      await this.authorizeReview(id, userId, tenantId, roles, 'reject');
    else await this.ensureExists(id, tenantId);
    return this.transition(id, tenantId, ['verified'], 'draft'); // → draft
  }
}
