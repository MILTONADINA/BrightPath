import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';

// Assessment status-transition workflow extracted from
// GradesAssessmentsService for Q-10. Each method is a status change
// gated by the assessment existing under the same tenant. Verbs that
// belong to a role (hod, exam officer) move it through the
// draft → verified → released chain; rejectAssessment / releaseGrades
// are the explicit named transitions. Self-contained: only Prisma.

@Injectable()
export class GradesAssessmentsWorkflowService {
  constructor(private prisma: PrismaService) {}

  private async ensureExists(id: string, tenantId: string) {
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
    from: string[],
    to: string,
  ) {
    const claimed = await this.prisma.assessments.updateMany({
      where: { id, tenant_id: tenantId, status: { in: from } },
      data: { status: to, updated_at: new Date() },
    });
    if (claimed.count === 0) {
      throw new ConflictException(
        'Assessment status changed concurrently; please retry',
      );
    }
    return this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async updateAssessmentStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    const current = await this.ensureExists(id, tenantId);
    // Object-level auth (R88 parity): bind a plain teacher to the assessments
    // they teach; privileged roles bypass. The @Roles gate alone lets ANY
    // teacher flip ANY tenant assessment's status — this closes that hole.
    await assertCallerCanMutateAssessment(
      this.prisma,
      current,
      tenantId,
      caller,
    );
    return this.transition(id, tenantId, [current.status ?? 'draft'], status);
  }

  async verifyAssessmentAsHOD(
    id: string,
    approved: boolean,
    _notes: string,
    _userId: string,
    tenantId: string,
  ) {
    await this.ensureExists(id, tenantId);
    // HOD verification acts on a draft: approve -> verified, reject -> stays draft.
    return this.transition(
      id,
      tenantId,
      ['draft'],
      approved ? 'verified' : 'draft',
    );
  }

  async verifyAssessmentAsExamOfficer(
    id: string,
    approved: boolean,
    _notes: string,
    _userId: string,
    tenantId: string,
  ) {
    await this.ensureExists(id, tenantId);
    if (!approved) return null;
    // Exam-officer release acts on an HOD-verified assessment: verified -> released.
    return this.transition(id, tenantId, ['verified'], 'released');
  }

  async releaseGrades(id: string, tenantId: string) {
    await this.ensureExists(id, tenantId);
    return this.transition(id, tenantId, ['verified'], 'released');
  }

  async rejectAssessment(id: string, _reason: string, tenantId: string) {
    await this.ensureExists(id, tenantId);
    // Reject bounces a verified assessment back to draft.
    return this.transition(id, tenantId, ['verified'], 'draft');
  }
}
