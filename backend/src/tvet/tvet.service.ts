import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TvetService {
  constructor(private prisma: PrismaService) {}

  // ========== COMPETENCY UNITS ==========
  async createCompetencyUnit(
    data: Prisma.competency_unitsUncheckedCreateInput,
  ) {
    return this.prisma.competency_units.create({ data });
  }

  async findAllCompetencyUnits(
    tenantId: string,
    filters?: {
      programId?: string;
      level?: string;
      search?: string;
    },
  ) {
    const where: Prisma.competency_unitsWhereInput = { tenant_id: tenantId };

    if (filters?.programId) where.program_id = filters.programId;
    // level is Int, not String
    if (filters?.level) where.level = parseInt(filters.level);
    if (filters?.search) {
      where.OR = [
        { unit_title: { contains: filters.search, mode: 'insensitive' } },
        { unit_code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.competency_units.findMany({
      where,
      include: { programs: true },
      orderBy: [{ level: 'asc' }, { unit_code: 'asc' }],
    });
  }

  async findCompetencyUnitById(id: string, tenantId: string) {
    const unit = await this.prisma.competency_units.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        programs: true,
        competency_assessments: {
          include: { students: true },
          orderBy: { assessment_date: 'desc' },
        },
      },
    });
    if (!unit) throw new NotFoundException('Competency unit not found');
    return unit;
  }

  async updateCompetencyUnit(
    id: string,
    tenantId: string,
    data: Prisma.competency_unitsUncheckedUpdateInput,
  ) {
    await this.findCompetencyUnitById(id, tenantId);
    return this.prisma.competency_units.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteCompetencyUnit(id: string, tenantId: string) {
    await this.findCompetencyUnitById(id, tenantId);
    return this.prisma.competency_units.delete({ where: { id } });
  }

  // ========== COMPETENCY ASSESSMENTS ==========
  async createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
  ) {
    // Determine overall result
    const theoryResult = data.theory_result as string;
    const practicalResult = data.practical_result as string;

    let overallResult = 'not_yet_competent';
    if (theoryResult === 'competent' && practicalResult === 'competent') {
      overallResult = 'competent';
    }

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
      include: {
        competency_units: true,
        students: true,
      },
      orderBy: { assessment_date: 'desc' },
    });
  }

  async updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
  ) {
    // Recalculate overall result if theory or practical changed
    let overallResult = undefined;
    if (data.theory_result || data.practical_result) {
      const current = await this.prisma.competency_assessments.findUnique({
        where: { id },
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

    return this.prisma.competency_assessments.update({
      where: { id },
      data: {
        ...data,
        ...(overallResult && { overall_result: overallResult }),
        updated_at: new Date(),
      },
    });
  }

  async deleteCompetencyAssessment(id: string) {
    return this.prisma.competency_assessments.delete({ where: { id } });
  }

  // ========== INDUSTRY ATTACHMENTS ==========
  async createAttachment(
    data: Prisma.industry_attachmentsUncheckedCreateInput,
  ) {
    return this.prisma.industry_attachments.create({ data });
  }

  async findAttachments(
    tenantId: string,
    filters?: {
      studentId?: string;
      status?: string;
      supervisorId?: string;
      upcoming?: boolean;
      ongoing?: boolean;
    },
  ) {
    const where: Prisma.industry_attachmentsWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;
    // Note: institution_supervisor_id doesn't exist in industry_attachments schema
    if (filters?.upcoming) {
      where.start_date = { gt: new Date() };
      where.status = { in: ['pending', 'approved'] };
    }
    if (filters?.ongoing) {
      where.start_date = { lte: new Date() };
      where.end_date = { gte: new Date() };
      where.status = 'ongoing';
    }

    return this.prisma.industry_attachments.findMany({
      where,
      include: { students: true },
      orderBy: { start_date: 'desc' },
    });
  }

  async findAttachmentById(id: string, tenantId: string) {
    const attachment = await this.prisma.industry_attachments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: true,
        attachment_logbooks: { orderBy: { entry_date: 'desc' } },
      },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    return attachment;
  }

  async updateAttachment(
    id: string,
    tenantId: string,
    data: Prisma.industry_attachmentsUncheckedUpdateInput,
  ) {
    await this.findAttachmentById(id, tenantId);
    return this.prisma.industry_attachments.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async approveAttachment(id: string, tenantId: string, approverId: string) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'pending') {
      throw new BadRequestException('Attachment is not pending approval');
    }

    return this.prisma.industry_attachments.update({
      where: { id },
      data: {
        status: 'approved',
        approved_by: approverId,
        approval_date: new Date(),
      },
    });
  }

  async startAttachment(id: string, tenantId: string) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'approved') {
      throw new BadRequestException('Attachment must be approved first');
    }

    return this.prisma.industry_attachments.update({
      where: { id },
      data: { status: 'ongoing' },
    });
  }

  async completeAttachment(
    id: string,
    tenantId: string,
    evaluationScore: number,
  ) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'ongoing') {
      throw new BadRequestException('Attachment is not ongoing');
    }

    return this.prisma.industry_attachments.update({
      where: { id },
      data: {
        status: 'completed',
        final_score: evaluationScore,
      },
    });
  }

  // ========== LOGBOOK ENTRIES ==========
  async addLogbookEntry(data: Prisma.attachment_logbooksUncheckedCreateInput) {
    return this.prisma.attachment_logbooks.create({ data });
  }

  async findLogbookEntries(attachmentId: string) {
    return this.prisma.attachment_logbooks.findMany({
      where: { attachment_id: attachmentId },
      orderBy: { entry_date: 'desc' },
    });
  }

  async updateLogbookEntry(
    id: string,
    data: Prisma.attachment_logbooksUncheckedUpdateInput,
  ) {
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async approveLogbookEntry(id: string, approverId: string) {
    // Note: supervisor_approved fields don't exist in attachment_logbooks schema
    // We can only update supervisor_comments or signature
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: {
        supervisor_comments: `Approved by ${approverId}`,
      },
    });
  }

  // ========== STUDENT COMPETENCY PROGRESS ==========
  async getStudentCompetencyProgress(
    studentId: string,
    tenantId: string,
    programId?: string,
  ) {
    const whereClause: Prisma.competency_assessmentsWhereInput = {
      student_id: studentId,
      tenant_id: tenantId,
    };

    if (programId) {
      whereClause.competency_units = { program_id: programId };
    }

    const assessments = await this.prisma.competency_assessments.findMany({
      where: whereClause,
      include: { competency_units: true },
      orderBy: { assessment_date: 'desc' },
    });

    // Get all units for the program
    const allUnits = await this.prisma.competency_units.findMany({
      where: {
        tenant_id: tenantId,
        ...(programId && { program_id: programId }),
      },
    });

    // Calculate progress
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

  // ========== STATS ==========
  async getTvetStats(tenantId: string) {
    const [
      totalUnits,
      totalAssessments,
      competentAssessments,
      activeAttachments,
      pendingApprovals,
    ] = await Promise.all([
      this.prisma.competency_units.count({ where: { tenant_id: tenantId } }),
      this.prisma.competency_assessments.count({
        where: { tenant_id: tenantId },
      }),
      this.prisma.competency_assessments.count({
        where: { tenant_id: tenantId, overall_result: 'competent' },
      }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'ongoing' },
      }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'pending' },
      }),
    ]);

    const competencyRate =
      totalAssessments > 0
        ? Math.round((competentAssessments / totalAssessments) * 100)
        : 0;

    return {
      totalCompetencyUnits: totalUnits,
      totalAssessments,
      competentAssessments,
      competencyRate,
      activeAttachments,
      pendingAttachmentApprovals: pendingApprovals,
    };
  }
}
