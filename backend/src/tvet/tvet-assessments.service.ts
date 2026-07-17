import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assertStudentInTenant,
  toDateOnly,
} from '../counseling/counseling.helpers';
// prettier-ignore
import { findDuplicateCompetencyAssessment, COMPETENCY_ASSESSMENT_INCLUDE, queryCompetencyProgressCounts } from './tvet-assessments.helpers';
// prettier-ignore
import { assertCallerCanMutateCompetencyAssessment, CompetencyAssessmentCaller } from './tvet-assessment-ownership';

@Injectable()
export class TvetAssessmentsService {
  constructor(private prisma: PrismaService) {}

  async createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
  ) {
    // R13-01: student_id, unit_id and enrollment_id are client-supplied FKs.
    // The DB role bypasses RLS and each FK only requires the row to exist in
    // SOME tenant, so without these guards a tenant-A assessor could reference
    // tenant-B's rows (stamped tenant A) and the includes below leak them.
    await assertStudentInTenant(this.prisma, data.tenant_id, data.student_id);
    const unit = await this.prisma.competency_units.findFirst({
      where: { id: data.unit_id, tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!unit)
      throw new NotFoundException(`Competency unit ${data.unit_id} not found`);
    const enrollment = await this.prisma.student_program_enrollments.findFirst({
      where: { id: data.enrollment_id, tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!enrollment)
      throw new NotFoundException(`Enrollment ${data.enrollment_id} not found`);
    const overallResult =
      data.theory_result === 'competent' &&
      data.practical_result === 'competent'
        ? 'competent'
        : 'not_yet_competent';
    const dup = await findDuplicateCompetencyAssessment(this.prisma, data);
    if (dup) return dup;
    return this.prisma.competency_assessments.create({
      data: {
        ...data,
        // assessment_date arrives as a YYYY-MM-DD string from the DTO; the
        // column is @db.Date, so normalise to a UTC-midnight Date for Prisma.
        ...(typeof data.assessment_date === 'string' && {
          assessment_date: toDateOnly(data.assessment_date),
        }),
        overall_result: overallResult,
      },
      include: COMPETENCY_ASSESSMENT_INCLUDE,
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
      include: COMPETENCY_ASSESSMENT_INCLUDE,
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
    tenantId: string,
    caller?: CompetencyAssessmentCaller,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.competency_assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Assessment not found');
    // Object-level auth: a plain teacher may only edit a result they assessed;
    // privileged roles bypass. Prevents a peer overriding another's grade.
    assertCallerCanMutateCompetencyAssessment(existing, caller);
    let overallResult: string | undefined = undefined;
    if (data.theory_result || data.practical_result) {
      const theoryResult =
        (data.theory_result as string) || existing.theory_result;
      const practicalResult =
        (data.practical_result as string) || existing.practical_result;
      overallResult =
        theoryResult === 'competent' && practicalResult === 'competent'
          ? 'competent'
          : 'not_yet_competent';
    }
    return this.prisma.competency_assessments.update({
      where: { id },
      data: {
        ...data,
        // assessment_date arrives as a YYYY-MM-DD string from the DTO; the
        // column is @db.Date, so normalise to a UTC-midnight Date (mirror
        // createCompetencyAssessment) — a raw string would fail the write.
        ...(typeof data.assessment_date === 'string' && {
          assessment_date: toDateOnly(data.assessment_date),
        }),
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
    // R33: `progress` stays a bounded page, but the summary must cover the WHOLE
    // program — allUnits (take:200) truncated the denominator. Full-set, DB-side.
    const { totalUnits, competentUnits, notYetCompetent, notAssessed } =
      await queryCompetencyProgressCounts(
        this.prisma,
        tenantId,
        studentId,
        programId,
      );
    return {
      progress: unitProgress,
      summary: {
        totalUnits,
        competentUnits,
        progressPercentage:
          totalUnits > 0 ? Math.round((competentUnits / totalUnits) * 100) : 0,
        notYetCompetent,
        notAssessed,
      },
    };
  }
}
