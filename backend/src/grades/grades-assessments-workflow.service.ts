import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  isPrivilegedAssessmentRole,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import {
  assertAssessmentStatusEdge,
  predecessorsOf,
} from '../assessments/assessment-status-graph';
import { assertHodAuthorityAudited } from './hod-department-guard';
import {
  findWorkflowAssessment,
  transitionWorkflowAssessment,
} from './grades-assessment-exists.helper';

const suppliedCaller = (userId: string, roles?: string[]) =>
  roles === undefined ? undefined : { userId, roles };

@Injectable()
export class GradesAssessmentsWorkflowService {
  constructor(
    private prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async updateAssessmentStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    const approving = status === 'verified' || status === 'released';
    const current = await findWorkflowAssessment(
      this.prisma,
      id,
      tenantId,
      caller,
      approving ? caller?.userId : undefined,
    );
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
    return transitionWorkflowAssessment(
      this.prisma,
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
    await findWorkflowAssessment(
      this.prisma,
      id,
      tenantId,
      suppliedCaller(userId, roles),
      approved ? userId : undefined,
    );
    // R75: dept-bind the HOD (blanket @Roles let a Science HOD verify History).
    await this.assertHodAuthority(id, userId, tenantId, roles, 'verify-hod');
    // Approve → verified, reject → draft. The HOD acts only on assessments the
    // graph lets reach verified (today: submitted), read from the same table
    // the generic transition uses (INV-AUTHZ-023).
    return transitionWorkflowAssessment(
      this.prisma,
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
    await findWorkflowAssessment(
      this.prisma,
      id,
      tenantId,
      suppliedCaller(userId, roles),
      approved ? userId : undefined,
    );
    if (!approved) return null;
    return transitionWorkflowAssessment(
      this.prisma,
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
    await findWorkflowAssessment(
      this.prisma,
      id,
      tenantId,
      suppliedCaller(userId, roles),
      userId,
    );
    return transitionWorkflowAssessment(
      this.prisma,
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
    await findWorkflowAssessment(
      this.prisma,
      id,
      tenantId,
      userId ? suppliedCaller(userId, roles) : undefined,
    );
    // R75: same dept binding as verify-hod — reject is HOD-reachable too.
    if (userId) {
      await this.assertHodAuthority(id, userId, tenantId, roles, 'reject');
    }
    return transitionWorkflowAssessment(
      this.prisma,
      id,
      tenantId,
      ['verified'],
      'draft',
    ); // → draft
  }
}
