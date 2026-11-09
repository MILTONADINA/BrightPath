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
import { assertHodAuthorityAudited } from './hod-department-guard';
import { transitionAssessmentWithGradeLock } from './grades-assessment-transition.helper';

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

  /**
   * Atomic compare-and-set: flip the assessment to `to` only if it is still in
   * one of the expected source states `from`. A concurrent transition (between
   * ensureExists and this write) makes count===0 -> 409 (no double-flip).
   */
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
    // transition: role gate on verify/release and on leaving verified, then the
    // edge check. Runs before any write.
    assertAssessmentStatusEdge({
      current: current.status,
      target: status,
      privileged: !caller || isPrivilegedAssessmentRole(caller.roles),
    });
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
    // The CAS keys on the stored source status exactly, NULL included: a NULL
    // row is never matched by `IN ('draft')`, so mapping it to 'draft' here
    // made every attempt 409 (INV-AUTHZ-023 compare-and-set on the source state).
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
    await this.ensureExists(id, tenantId, suppliedCaller(userId, roles));
    // R75: dept-bind the HOD (blanket @Roles let a Science HOD verify History).
    await this.assertHodAuthority(id, userId, tenantId, roles, 'verify-hod');
    // Approve → verified, reject → draft. The HOD acts only on assessments the
    // graph lets reach verified (today: submitted), read from the same table
    // the generic transition uses (INV-AUTHZ-023).
    return this.transition(
      id,
      tenantId,
      predecessorsOf('verified'),
      approved ? 'verified' : 'draft',
    );
  }

  private assertHodAuthority(
    id: string,
    userId: string,
    tenantId: string,
    roles: string[] | undefined,
    action: string,
  ) {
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
    await this.ensureExists(id, tenantId, suppliedCaller(userId, roles));
    if (!approved) return null;
    return this.transition(
      id,
      tenantId,
      predecessorsOf('released'),
      'released',
      userId,
    ); // verified→released
  }

  async releaseGrades(
    id: string,
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    await this.ensureExists(id, tenantId, suppliedCaller(userId, roles));
    return this.transition(
      id,
      tenantId,
      predecessorsOf('released'),
      'released',
      userId,
    );
  }

  async rejectAssessment(
    id: string,
    _reason: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    await this.ensureExists(
      id,
      tenantId,
      userId ? suppliedCaller(userId, roles) : undefined,
    );
    // R75: same dept binding as verify-hod — reject is HOD-reachable too.
    if (userId) {
      await this.assertHodAuthority(id, userId, tenantId, roles, 'reject');
    }
    return this.transition(id, tenantId, ['verified'], 'draft'); // → draft
  }
}
