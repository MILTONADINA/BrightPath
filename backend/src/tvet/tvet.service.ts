import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAssessmentsService } from './tvet-assessments.service';
import {
  TvetAttachmentsService,
  AttachmentUpdateInput,
} from './tvet-attachments.service';
import {
  TvetLogbookService,
  AddLogbookEntryInput,
  UpdateLogbookEntryInput,
} from './tvet-logbook.service';
import {
  AttachmentCreateInput,
  AttachmentOwnershipContext,
} from './tvet-attachments.helpers';
import { CompetencyAssessmentCaller } from './tvet-assessment-ownership';
import { TvetPageQuery } from './tvet-catalog-pagination.helper';

// TvetService — thin facade delegating to focused sub-services.
@Injectable()
export class TvetService {
  constructor(
    private readonly competency: TvetCompetencyService,
    private readonly assessments: TvetAssessmentsService,
    private readonly attachments: TvetAttachmentsService,
    private readonly logbook: TvetLogbookService,
  ) {}

  // ---- COMPETENCY UNITS ----
  createCompetencyUnit(data: Prisma.competency_unitsUncheckedCreateInput) {
    return this.competency.createCompetencyUnit(data);
  }
  findAllCompetencyUnits(
    tenantId: string,
    filters?: {
      programId?: string;
      level?: string;
      search?: string;
    } & TvetPageQuery,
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
    caller?: CompetencyAssessmentCaller,
  ) {
    return this.assessments.createCompetencyAssessment(data, caller);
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
    return this.assessments.findCompetencyAssessments(tenantId, filters);
  }
  updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
    tenantId: string,
    caller?: CompetencyAssessmentCaller,
  ) {
    return this.assessments.updateCompetencyAssessment(
      id,
      data,
      tenantId,
      caller,
    );
  }
  deleteCompetencyAssessment(id: string, tenantId: string) {
    return this.assessments.deleteCompetencyAssessment(id, tenantId);
  }
  getStudentCompetencyProgress(
    studentId: string,
    tenantId: string,
    programId?: string,
  ) {
    return this.assessments.getStudentCompetencyProgress(
      studentId,
      tenantId,
      programId,
    );
  }

  // ---- ATTACHMENTS ----
  createAttachment(data: AttachmentCreateInput) {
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
  updateAttachment(id: string, tenantId: string, data: AttachmentUpdateInput) {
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
  addLogbookEntry(
    data: AddLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    return this.logbook.addLogbookEntry(data, owner);
  }
  findLogbookEntries(attachmentId: string, tenantId = '') {
    return this.logbook.findLogbookEntries(attachmentId, tenantId);
  }
  updateLogbookEntry(
    id: string,
    data: UpdateLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    return this.logbook.updateLogbookEntry(id, data, owner);
  }
  approveLogbookEntry(id: string, approverId: string, tenantId: string) {
    return this.logbook.approveLogbookEntry(id, approverId, tenantId);
  }
}
