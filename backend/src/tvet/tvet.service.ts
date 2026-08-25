import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAssessmentsService } from './tvet-assessments.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetLogbookService } from './tvet-logbook.service';
import { CompetencyAssessmentCaller } from './tvet-assessment-ownership';
import { TvetPageQuery } from './tvet-catalog-pagination.helper';
import { TvetUnitCaller } from './tvet-competency-scope.helper';
import { TvetAttachmentFacadeHelper } from './tvet-attachment-facade.helper';

// TvetService — thin facade delegating to focused sub-services.
@Injectable()
export class TvetService extends TvetAttachmentFacadeHelper {
  constructor(
    private readonly competency: TvetCompetencyService,
    private readonly assessments: TvetAssessmentsService,
    attachments: TvetAttachmentsService,
    logbook: TvetLogbookService,
  ) {
    super(attachments, logbook);
  }

  // ---- COMPETENCY UNITS ----
  createCompetencyUnit(
    data: Prisma.competency_unitsUncheckedCreateInput,
    caller?: TvetUnitCaller,
  ) {
    return this.competency.createCompetencyUnit(data, caller);
  }
  findAllCompetencyUnits(
    tenantId: string,
    filters?: {
      programId?: string;
      level?: string;
      search?: string;
    } & TvetPageQuery,
    caller?: TvetUnitCaller,
  ) {
    return this.competency.findAllCompetencyUnits(tenantId, filters, caller);
  }
  findCompetencyUnitById(
    id: string,
    tenantId: string,
    caller?: TvetUnitCaller,
  ) {
    return this.competency.findCompetencyUnitById(id, tenantId, caller);
  }
  updateCompetencyUnit(
    id: string,
    tenantId: string,
    data: Prisma.competency_unitsUncheckedUpdateInput,
    caller?: TvetUnitCaller,
  ) {
    return this.competency.updateCompetencyUnit(id, tenantId, data, caller);
  }
  deleteCompetencyUnit(id: string, tenantId: string, caller?: TvetUnitCaller) {
    return this.competency.deleteCompetencyUnit(id, tenantId, caller);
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
    caller?: CompetencyAssessmentCaller,
  ) {
    return this.assessments.findCompetencyAssessments(
      tenantId,
      filters,
      caller,
    );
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
  deleteCompetencyAssessment(
    id: string,
    tenantId: string,
    caller?: CompetencyAssessmentCaller,
  ) {
    return this.assessments.deleteCompetencyAssessment(id, tenantId, caller);
  }
  getStudentCompetencyProgress(
    studentId: string,
    tenantId: string,
    programId?: string,
    actorUserId?: string,
  ) {
    return this.assessments.getStudentCompetencyProgress(
      studentId,
      tenantId,
      programId,
      actorUserId,
    );
  }
}
