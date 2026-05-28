import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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

  async updateAssessmentStatus(id: string, tenantId: string, status: string) {
    await this.ensureExists(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: { status, updated_at: new Date() },
    });
  }

  async verifyAssessmentAsHOD(
    id: string,
    approved: boolean,
    _notes: string,
    _userId: string,
    tenantId: string,
  ) {
    await this.ensureExists(id, tenantId);
    if (approved) {
      return this.prisma.assessments.update({
        where: { id },
        data: { status: 'verified', updated_at: new Date() },
      });
    }
    return this.prisma.assessments.update({
      where: { id },
      data: { status: 'draft', updated_at: new Date() },
    });
  }

  async verifyAssessmentAsExamOfficer(
    id: string,
    approved: boolean,
    _notes: string,
    _userId: string,
    tenantId: string,
  ) {
    await this.ensureExists(id, tenantId);
    if (approved) {
      return this.prisma.assessments.update({
        where: { id },
        data: { status: 'released', updated_at: new Date() },
      });
    }
    return null;
  }

  async releaseGrades(id: string, tenantId: string) {
    await this.ensureExists(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: { status: 'released', updated_at: new Date() },
    });
  }

  async rejectAssessment(id: string, _reason: string, tenantId: string) {
    await this.ensureExists(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: { status: 'draft', updated_at: new Date() },
    });
  }
}
