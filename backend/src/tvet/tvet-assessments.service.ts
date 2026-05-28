import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TvetAssessmentsService {
  constructor(private prisma: PrismaService) {}

  async createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
  ) {
    const theoryResult = data.theory_result;
    const practicalResult = data.practical_result;
    let overallResult = 'not_yet_competent';
    if (theoryResult === 'competent' && practicalResult === 'competent')
      overallResult = 'competent';
    return this.prisma.competency_assessments.create({
      data: { ...data, overall_result: overallResult },
      include: { competency_units: true, students: true },
    });
  }

  async findCompetencyAssessments(
    tenantId: string,
    filters?: {
      studentId?: string;
      unitId?: string;
      assessorId?: string;
      result?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const where: Prisma.competency_assessmentsWhereInput = {
      tenant_id: tenantId,
    };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.unitId) where.unit_id = filters.unitId;
    if (filters?.assessorId) where.assessor_id = filters.assessorId;
    if (filters?.result) where.overall_result = filters.result;
    if (filters?.fromDate || filters?.toDate) {
      where.assessment_date = {};
      if (filters?.fromDate) where.assessment_date.gte = filters.fromDate;
      if (filters?.toDate) where.assessment_date.lte = filters.toDate;
    }
    return this.prisma.competency_assessments.findMany({
      where,
      include: { competency_units: true, students: true },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    let overallResult: string | undefined = undefined;
    if (data.theory_result || data.practical_result) {
      const current = await this.prisma.competency_assessments.findFirst({
        where: { id, tenant_id: tenantId },
      });
      const theoryResult =
        (data.theory_result as string) || current?.theory_result;
      const practicalResult =
        (data.practical_result as string) || current?.practical_result;
      overallResult =
        theoryResult === 'competent' && practicalResult === 'competent'
          ? 'competent'
          : 'not_yet_competent';
    }
    const existing = await this.prisma.competency_assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException('Competency assessment not found');
    return this.prisma.competency_assessments.update({
      where: { id },
      data: {
        ...data,
        ...(overallResult && { overall_result: overallResult }),
        updated_at: new Date(),
      },
    });
  }

  async deleteCompetencyAssessment(id: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.competency_assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException('Competency assessment not found');
    return this.prisma.competency_assessments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getStudentCompetencyProgress(
    studentId: string,
    tenantId: string,
    programId?: string,
  ) {
    const whereClause: Prisma.competency_assessmentsWhereInput = {
      student_id: studentId,
      tenant_id: tenantId,
    };
    if (programId) whereClause.competency_units = { program_id: programId };

    const assessments = await this.prisma.competency_assessments.findMany({
      where: whereClause,
      include: { competency_units: true },
      orderBy: { assessment_date: 'desc' },
      take: 500,
    });

    const allUnits = await this.prisma.competency_units.findMany({
      where: {
        tenant_id: tenantId,
        ...(programId && { program_id: programId }),
      },
      take: 200,
    });

    const unitProgress = allUnits.map((unit) => {
      const unitAssessments = assessments.filter((a) => a.unit_id === unit.id);
      const latestAssessment = unitAssessments[0];
      return {
        unit,
        status: latestAssessment?.overall_result || 'not_assessed',
        latestAssessment,
        attemptCount: unitAssessments.length,
      };
    });

    const competentCount = unitProgress.filter(
      (p) => p.status === 'competent',
    ).length;
    const totalUnits = allUnits.length;

    return {
      progress: unitProgress,
      summary: {
        totalUnits,
        competentUnits: competentCount,
        progressPercentage:
          totalUnits > 0 ? Math.round((competentCount / totalUnits) * 100) : 0,
        notYetCompetent: unitProgress.filter(
          (p) => p.status === 'not_yet_competent',
        ).length,
        notAssessed: unitProgress.filter((p) => p.status === 'not_assessed')
          .length,
      },
    };
  }
}
