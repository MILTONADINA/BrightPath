import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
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
      take: 100,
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
    return this.prisma.competency_units.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== COMPETENCY ASSESSMENTS ==========
  async createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
  ) {
    // Determine overall result
    const theoryResult = data.theory_result;
    const practicalResult = data.practical_result;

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
      take: 100,
    });
  }

  async updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Recalculate overall result if theory or practical changed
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

    // Verify tenant ownership
    const existing = await this.prisma.competency_assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Competency assessment not found');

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
    if (!existing) throw new NotFoundException('Competency assessment not found');
    return this.prisma.competency_assessments.deleteMany({ where: { id, tenant_id: tenantId } });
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
      take: 100,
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
      take: 100,
    });
  }

  async updateLogbookEntry(
    id: string,
    data: Prisma.attachment_logbooksUncheckedUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async approveLogbookEntry(id: string, approverId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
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
      take: 500,
    });

    // Get all units for the program
    const allUnits = await this.prisma.competency_units.findMany({
      where: {
        tenant_id: tenantId,
        ...(programId && { program_id: programId }),
      },
      take: 200,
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

  // ========== GRADE ATTACHMENT ==========
  async gradeAttachment(
    id: string,
    tenantId: string,
    scores: {
      industry_supervisor_score: number;
      institution_assessor_score: number;
    },
  ) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'ongoing') {
      throw new BadRequestException('Attachment must be ongoing to grade');
    }

    const finalScore =
      (scores.industry_supervisor_score + scores.institution_assessor_score) /
      2;

    return this.prisma.industry_attachments.update({
      where: { id },
      data: {
        industry_supervisor_score: scores.industry_supervisor_score,
        institution_assessor_score: scores.institution_assessor_score,
        final_score: finalScore,
        status: 'completed',
        updated_at: new Date(),
      },
    });
  }

  // ========== PRINCIPAL DASHBOARD STATS ==========
  async getPrincipalStats(tenantId: string) {
    const [students, staff, units, attachments] = await Promise.all([
      this.prisma.students.count({ where: { tenant_id: tenantId } }),
      this.prisma.staff.count({ where: { tenant_id: tenantId } }),
      this.prisma.competency_units.count({ where: { tenant_id: tenantId } }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'ongoing' },
      }),
    ]);

    return {
      students,
      instructors: staff,
      trades: 0, // trade_departments table may not exist
      partners: 0, // industry_partners table may not exist
      activeAttachments: attachments,
      competencyUnits: units,
    };
  }

  // ========== LIAISON STATS ==========
  async getLiaisonStats(tenantId: string) {
    const [active, pending] = await Promise.all([
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'ongoing' },
      }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: { in: ['pending', 'approved'] } },
      }),
    ]);

    return {
      totalPartners: 0,
      activePartners: 0,
      activePlacements: active,
      pendingPlacements: pending,
    };
  }

  // ========== HOD STATS ==========
  async getHodStats(tenantId: string) {
    const [units, completed] = await Promise.all([
      this.prisma.competency_units.count({ where: { tenant_id: tenantId } }),
      this.prisma.competency_assessments.count({
        where: { tenant_id: tenantId, overall_result: 'competent' },
      }),
    ]);

    return {
      units,
      instructors: 0,
      trainees: 0,
      completedAssessments: completed,
    };
  }

  // ========== WORKSHOP STATS ==========
  getWorkshopStats(_tenantId: string) {
    // workshop_equipment table may not exist, return zeros
    return {
      total: 0,
      available: 0,
      inUse: 0,
      maintenance: 0,
      needsRepair: 0,
    };
  }

  // ========== INSTRUCTOR UNITS ==========
  async getInstructorAssignedUnits(tenantId: string, userId: string) {
    // Get assessments where user is assessor to find their units
    const assessments = await this.prisma.competency_assessments.findMany({
      where: { tenant_id: tenantId, assessor_id: userId },
      select: { unit_id: true },
      distinct: ['unit_id'],
      take: 200,
    });

    const unitIds = assessments.map((a) => a.unit_id);
    if (unitIds.length === 0) return [];

    return this.prisma.competency_units.findMany({
      where: { id: { in: unitIds } },
      include: { programs: true },
      take: 200,
    });
  }

  // ========== PENDING ASSESSMENTS FOR INSTRUCTOR ==========
  async getPendingAssessmentsCount(tenantId: string, assessorId: string) {
    // Count assessments that need review (not_yet_competent)
    return this.prisma.competency_assessments.count({
      where: {
        tenant_id: tenantId,
        assessor_id: assessorId,
        overall_result: 'not_yet_competent',
      },
    });
  }

  // ========== INSTRUCTOR TRAINEE COUNT ==========
  async getInstructorTraineeCount(tenantId: string, assessorId: string) {
    const result = await this.prisma.competency_assessments.groupBy({
      by: ['student_id'],
      where: { tenant_id: tenantId, assessor_id: assessorId },
    });
    return result.length;
  }

  // ========== PENDING LOGBOOKS COUNT ==========
  async getPendingLogbooksCount(tenantId: string) {
    return this.prisma.attachment_logbooks.count({
      where: { tenant_id: tenantId, supervisor_comments: null },
    });
  }

  // ========== COMPETENCY PASS RATES ==========
  async getCompetencyPassRates(tenantId: string) {
    const assessments = await this.prisma.competency_assessments.findMany({
      where: { tenant_id: tenantId },
      select: { unit_id: true, overall_result: true },
      take: 500,
    });

    const rates: Record<string, { total: number; passed: number }> = {};
    assessments.forEach((a) => {
      if (!rates[a.unit_id]) {
        rates[a.unit_id] = { total: 0, passed: 0 };
      }
      rates[a.unit_id].total++;
      if (a.overall_result === 'competent') {
        rates[a.unit_id].passed++;
      }
    });

    return rates;
  }

  // ========== TRADE DEPARTMENTS CRUD ==========
  async getTrades(tenantId: string) {
    const trades = await this.prisma.trade_departments.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { name: 'asc' },
      take: 100,
    });

    return trades.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      trade_category: t.trade_category,
      is_active: t.is_active,
      description: t.description,
      created_at: t.created_at,
      updated_at: t.updated_at,
    }));
  }

  async getTradeById(id: string, tenantId: string) {
    const trade = await this.prisma.trade_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!trade) {
      throw new NotFoundException(`Trade with ID ${id} not found`);
    }

    return {
      id: trade.id,
      name: trade.name,
      code: trade.code,
      trade_category: trade.trade_category,
      is_active: trade.is_active,
      description: trade.description,
      created_at: trade.created_at,
      updated_at: trade.updated_at,
    };
  }

  async createTrade(
    tenantId: string,
    data: {
      name: string;
      code: string;
      trade_category?: string;
      description?: string;
    },
  ) {
    // Check for duplicate code
    const existing = await this.prisma.trade_departments.findFirst({
      where: { tenant_id: tenantId, code: data.code.toUpperCase() },
    });

    if (existing) {
      throw new BadRequestException(
        `Trade with code ${data.code} already exists`,
      );
    }

    const trade = await this.prisma.trade_departments.create({
      data: {
        tenant_id: tenantId,
        name: data.name.trim(),
        code: data.code.toUpperCase().trim(),
        trade_category: data.trade_category?.trim() || null,
        description: data.description?.trim() || null,
        is_active: true,
      },
    });

    return {
      id: trade.id,
      name: trade.name,
      code: trade.code,
      trade_category: trade.trade_category,
      is_active: trade.is_active,
      created_at: trade.created_at,
      updated_at: trade.updated_at,
    };
  }

  async updateTrade(
    id: string,
    tenantId: string,
    data: {
      name?: string;
      code?: string;
      trade_category?: string;
      description?: string;
      is_active?: boolean;
    },
  ) {
    const existing = await this.prisma.trade_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Trade with ID ${id} not found`);
    }

    // Check for duplicate code if updating
    if (data.code && data.code.toUpperCase() !== existing.code) {
      const duplicate = await this.prisma.trade_departments.findFirst({
        where: {
          tenant_id: tenantId,
          code: data.code.toUpperCase(),
          NOT: { id },
        },
      });

      if (duplicate) {
        throw new BadRequestException(
          `Trade with code ${data.code} already exists`,
        );
      }
    }

    const updated = await this.prisma.trade_departments.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name.trim() }),
        ...(data.code && { code: data.code.toUpperCase().trim() }),
        ...(data.trade_category !== undefined && {
          trade_category: data.trade_category?.trim() || null,
        }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      code: updated.code,
      trade_category: updated.trade_category,
      is_active: updated.is_active,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }

  async deleteTrade(id: string, tenantId: string) {
    const existing = await this.prisma.trade_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Trade with ID ${id} not found`);
    }

    // Check for associated placements
    const placementCount = await this.prisma.attachment_placements.count({
      where: { trade_department_id: id },
    });

    if (placementCount > 0) {
      throw new BadRequestException(
        `Cannot delete trade with ${placementCount} active placements. Remove them first.`,
      );
    }

    await this.prisma.trade_departments.deleteMany({ where: { id, tenant_id: tenantId } });

    return { success: true, message: 'Trade deleted successfully' };
  }

  // ========== INDUSTRY PARTNERS CRUD ==========
  async getPartners(tenantId: string) {
    const partners = await this.prisma.industry_partners.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { company_name: 'asc' },
      take: 100,
    });

    return partners.map((p) => ({
      id: p.id,
      company_name: p.company_name,
      industry_sector: p.industry_sector,
      contact_person: p.contact_person,
      contact_email: p.contact_email,
      contact_phone: p.contact_phone,
      city: p.city,
      country: p.country,
      is_active: p.is_active,
      max_attachment_slots: p.max_attachment_slots,
      created_at: p.created_at,
      updated_at: p.updated_at,
    }));
  }

  async getPartnerById(id: string, tenantId: string) {
    const partner = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!partner) {
      throw new NotFoundException(`Partner with ID ${id} not found`);
    }

    return {
      id: partner.id,
      company_name: partner.company_name,
      industry_sector: partner.industry_sector,
      contact_person: partner.contact_person,
      contact_email: partner.contact_email,
      contact_phone: partner.contact_phone,
      city: partner.city,
      country: partner.country,
      is_active: partner.is_active,
      max_attachment_slots: partner.max_attachment_slots,
      created_at: partner.created_at,
      updated_at: partner.updated_at,
    };
  }

  async createPartner(
    tenantId: string,
    data: {
      company_name: string;
      industry_sector?: string;
      contact_person?: string;
      contact_email?: string;
      contact_phone?: string;
      city?: string;
      max_attachment_slots?: number;
    },
  ) {
    const partner = await this.prisma.industry_partners.create({
      data: {
        tenant_id: tenantId,
        company_name: data.company_name.trim(),
        industry_sector: data.industry_sector?.trim() || null,
        contact_person: data.contact_person?.trim() || null,
        contact_email: data.contact_email?.trim() || null,
        contact_phone: data.contact_phone?.trim() || null,
        city: data.city?.trim() || null,
        max_attachment_slots: data.max_attachment_slots || 5,
        is_active: true,
      },
    });

    return {
      id: partner.id,
      company_name: partner.company_name,
      industry_sector: partner.industry_sector,
      contact_person: partner.contact_person,
      contact_email: partner.contact_email,
      contact_phone: partner.contact_phone,
      city: partner.city,
      country: partner.country,
      is_active: partner.is_active,
      max_attachment_slots: partner.max_attachment_slots,
      created_at: partner.created_at,
      updated_at: partner.updated_at,
    };
  }

  async updatePartner(
    id: string,
    tenantId: string,
    data: {
      company_name?: string;
      industry_sector?: string;
      contact_person?: string;
      contact_email?: string;
      contact_phone?: string;
      city?: string;
      max_attachment_slots?: number;
      is_active?: boolean;
    },
  ) {
    const existing = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Partner with ID ${id} not found`);
    }

    const updated = await this.prisma.industry_partners.update({
      where: { id },
      data: {
        ...(data.company_name && { company_name: data.company_name.trim() }),
        ...(data.industry_sector !== undefined && {
          industry_sector: data.industry_sector?.trim() || null,
        }),
        ...(data.contact_person !== undefined && {
          contact_person: data.contact_person?.trim() || null,
        }),
        ...(data.contact_email !== undefined && {
          contact_email: data.contact_email?.trim() || null,
        }),
        ...(data.contact_phone !== undefined && {
          contact_phone: data.contact_phone?.trim() || null,
        }),
        ...(data.city !== undefined && { city: data.city?.trim() || null }),
        ...(data.max_attachment_slots !== undefined && {
          max_attachment_slots: data.max_attachment_slots,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
    });

    return {
      id: updated.id,
      company_name: updated.company_name,
      industry_sector: updated.industry_sector,
      contact_person: updated.contact_person,
      contact_email: updated.contact_email,
      contact_phone: updated.contact_phone,
      city: updated.city,
      country: updated.country,
      is_active: updated.is_active,
      max_attachment_slots: updated.max_attachment_slots,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }

  async deletePartner(id: string, tenantId: string) {
    const existing = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Partner with ID ${id} not found`);
    }

    // Check for associated placements
    const placementCount = await this.prisma.attachment_placements.count({
      where: { partner_id: id },
    });

    if (placementCount > 0) {
      throw new BadRequestException(
        `Cannot delete partner with ${placementCount} active placements.`,
      );
    }

    await this.prisma.industry_partners.deleteMany({ where: { id, tenant_id: tenantId } });

    return { success: true, message: 'Partner deleted successfully' };
  }
}
