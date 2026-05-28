import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetTradesService } from './tvet-trades.service';
import { TvetStatsService } from './tvet-stats.service';

// TvetService — thin facade delegating to focused sub-services.
@Injectable()
export class TvetService {
  constructor(
    private readonly competency: TvetCompetencyService,
    private readonly attachments: TvetAttachmentsService,
    private readonly industry: TvetIndustryService,
    private readonly trades: TvetTradesService,
    private readonly stats: TvetStatsService,
  ) {}

  // ---- COMPETENCY UNITS ----
  createCompetencyUnit(data: Prisma.competency_unitsUncheckedCreateInput) {
    return this.competency.createCompetencyUnit(data);
  }
  findAllCompetencyUnits(
    tenantId: string,
    filters?: { programId?: string; level?: string; search?: string },
  ) {
    return this.competency.findAllCompetencyUnits(tenantId, filters);
  }
  findCompetencyUnitById(id: string, tenantId: string) {
    return this.competency.findCompetencyUnitById(id, tenantId);
  }
  updateCompetencyUnit(
    id: string,
    tenantId: string,
    data: Prisma.competency_unitsUncheckedUpdateInput,
  ) {
    return this.competency.updateCompetencyUnit(id, tenantId, data);
  }
  deleteCompetencyUnit(id: string, tenantId: string) {
    return this.competency.deleteCompetencyUnit(id, tenantId);
  }

  // ---- COMPETENCY ASSESSMENTS ----
  createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
  ) {
    return this.competency.createCompetencyAssessment(data);
  }
  findCompetencyAssessments(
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
    return this.competency.findCompetencyAssessments(tenantId, filters);
  }
  updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
    tenantId: string,
  ) {
    return this.competency.updateCompetencyAssessment(id, data, tenantId);
  }
  deleteCompetencyAssessment(id: string, tenantId: string) {
    return this.competency.deleteCompetencyAssessment(id, tenantId);
  }
  getStudentCompetencyProgress(
    studentId: string,
    tenantId: string,
    programId?: string,
  ) {
    return this.competency.getStudentCompetencyProgress(
      studentId,
      tenantId,
      programId,
    );
  }

  // ---- ATTACHMENTS ----
  createAttachment(data: Prisma.industry_attachmentsUncheckedCreateInput) {
    return this.attachments.createAttachment(data);
  }
  findAttachments(
    tenantId: string,
    filters?: {
      studentId?: string;
      status?: string;
      supervisorId?: string;
      upcoming?: boolean;
      ongoing?: boolean;
    },
  ) {
    return this.attachments.findAttachments(tenantId, filters);
  }
  findAttachmentById(id: string, tenantId: string) {
    return this.attachments.findAttachmentById(id, tenantId);
  }
  updateAttachment(
    id: string,
    tenantId: string,
    data: Prisma.industry_attachmentsUncheckedUpdateInput,
  ) {
    return this.attachments.updateAttachment(id, tenantId, data);
  }
  approveAttachment(id: string, tenantId: string, approverId: string) {
    return this.attachments.approveAttachment(id, tenantId, approverId);
  }
  startAttachment(id: string, tenantId: string) {
    return this.attachments.startAttachment(id, tenantId);
  }
  completeAttachment(id: string, tenantId: string, evaluationScore: number) {
    return this.attachments.completeAttachment(id, tenantId, evaluationScore);
  }
  gradeAttachment(
    id: string,
    tenantId: string,
    scores: {
      industry_supervisor_score: number;
      institution_assessor_score: number;
    },
  ) {
    return this.attachments.gradeAttachment(id, tenantId, scores);
  }

  // ---- LOGBOOKS ----
  addLogbookEntry(data: Prisma.attachment_logbooksUncheckedCreateInput) {
    return this.attachments.addLogbookEntry(data);
  }
  findLogbookEntries(attachmentId: string) {
    return this.attachments.findLogbookEntries(attachmentId);
  }
  updateLogbookEntry(
    id: string,
    data: Prisma.attachment_logbooksUncheckedUpdateInput,
    tenantId: string,
  ) {
    return this.attachments.updateLogbookEntry(id, data, tenantId);
  }
  approveLogbookEntry(id: string, approverId: string, tenantId: string) {
    return this.attachments.approveLogbookEntry(id, approverId, tenantId);
  }

  // ---- TRADES ----
  getTrades(tenantId: string) {
    return this.trades.getTrades(tenantId);
  }
  getTradeById(id: string, tenantId: string) {
    return this.trades.getTradeById(id, tenantId);
  }
  createTrade(
    tenantId: string,
    data: {
      name: string;
      code: string;
      trade_category?: string;
      description?: string;
    },
  ) {
    return this.trades.createTrade(tenantId, data);
  }
  updateTrade(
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
    return this.trades.updateTrade(id, tenantId, data);
  }
  deleteTrade(id: string, tenantId: string) {
    return this.trades.deleteTrade(id, tenantId);
  }

  // ---- PARTNERS ----
  getPartners(tenantId: string) {
    return this.industry.getPartners(tenantId);
  }
  getPartnerById(id: string, tenantId: string) {
    return this.industry.getPartnerById(id, tenantId);
  }
  createPartner(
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
    return this.industry.createPartner(tenantId, data);
  }
  updatePartner(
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
    return this.industry.updatePartner(id, tenantId, data);
  }
  deletePartner(id: string, tenantId: string) {
    return this.industry.deletePartner(id, tenantId);
  }

  // ---- STATS ----
  getTvetStats(tenantId: string) {
    return this.stats.getTvetStats(tenantId);
  }
  getPrincipalStats(tenantId: string) {
    return this.stats.getPrincipalStats(tenantId);
  }
  getLiaisonStats(tenantId: string) {
    return this.stats.getLiaisonStats(tenantId);
  }
  getHodStats(tenantId: string) {
    return this.stats.getHodStats(tenantId);
  }
  getWorkshopStats(tenantId: string) {
    return this.stats.getWorkshopStats(tenantId);
  }
  getInstructorAssignedUnits(tenantId: string, userId: string) {
    return this.stats.getInstructorAssignedUnits(tenantId, userId);
  }
  getPendingAssessmentsCount(tenantId: string, assessorId: string) {
    return this.stats.getPendingAssessmentsCount(tenantId, assessorId);
  }
  getInstructorTraineeCount(tenantId: string, assessorId: string) {
    return this.stats.getInstructorTraineeCount(tenantId, assessorId);
  }
  getPendingLogbooksCount(tenantId: string) {
    return this.stats.getPendingLogbooksCount(tenantId);
  }
  getCompetencyPassRates(tenantId: string) {
    return this.stats.getCompetencyPassRates(tenantId);
  }
}
