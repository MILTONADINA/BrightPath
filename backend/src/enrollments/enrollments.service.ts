import { Injectable } from '@nestjs/common';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { EnrollmentUpdateInput } from './enrollment-update-input';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

interface EnrollmentFilters {
  classSectionId?: string;
  academicYearId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly querySvc: EnrollmentsQueryService,
    private readonly listsSvc: EnrollmentsListsService,
    private readonly mutationsSvc: EnrollmentsMutationsService,
    private readonly bulkSvc: EnrollmentsBulkService,
    private readonly promotionsSvc: EnrollmentsPromotionsService,
  ) {}

  // ---- FETCH ENROLLMENTS ----
  findAll(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters?: EnrollmentFilters,
  ) {
    return this.listsSvc.findAll(tenantId, scope, filters);
  }

  findByStudent(tenantId: string, studentId: string) {
    return this.listsSvc.findByStudent(tenantId, studentId);
  }

  findByStudentDetailed(tenantId: string, studentId: string) {
    return this.listsSvc.findByStudentDetailed(tenantId, studentId);
  }

  findByClass(tenantId: string, classSectionId: string, status = 'enrolled') {
    return this.listsSvc.findByClass(tenantId, classSectionId, status);
  }

  findByClassDetailed(
    tenantId: string,
    classSectionId: string,
    status = 'enrolled',
  ) {
    return this.listsSvc.findByClassDetailed(tenantId, classSectionId, status);
  }

  getClassStats(tenantId: string, classSectionId: string) {
    return this.querySvc.getClassStats(tenantId, classSectionId);
  }

  getActiveCount(tenantId: string, classSectionId: string) {
    return this.querySvc.getActiveCount(tenantId, classSectionId);
  }

  findOne(tenantId: string, id: string) {
    return this.querySvc.findOne(tenantId, id);
  }

  getStats(
    tenantId: string,
    scope: ActorOrganizationScope,
    academicYearId?: string,
  ) {
    return this.querySvc.getStats(tenantId, scope, academicYearId);
  }

  checkExisting(
    tenantId: string,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    status = 'enrolled',
  ) {
    return this.querySvc.checkExisting(
      tenantId,
      studentId,
      classSectionId,
      academicYearId,
      status,
    );
  }

  // ============================================
  // CRUD
  // ============================================

  create(data: {
    student_id: string;
    class_section_id: string;
    grade_level_id: string;
    academic_year_id: string;
    tenant_id: string;
    enrollment_date?: string;
  }) {
    return this.mutationsSvc.create(data);
  }

  update(tenantId: string, id: string, updates: EnrollmentUpdateInput) {
    return this.mutationsSvc.update(tenantId, id, updates);
  }

  delete(tenantId: string, id: string) {
    return this.mutationsSvc.delete(tenantId, id);
  }

  // ============================================
  // WITHDRAWAL / TRANSFER / COMPLETE
  // ============================================

  withdraw(tenantId: string, id: string, reason: string) {
    return this.mutationsSvc.withdraw(tenantId, id, reason);
  }

  transfer(
    tenantId: string,
    id: string,
    newClassSectionId: string,
    newGradeLevelId?: string,
  ) {
    return this.mutationsSvc.transfer(
      tenantId,
      id,
      newClassSectionId,
      newGradeLevelId,
    );
  }

  complete(tenantId: string, id: string) {
    return this.mutationsSvc.complete(tenantId, id);
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  bulkEnroll(
    enrollments: {
      student_id: string;
      class_section_id: string;
      grade_level_id: string;
      academic_year_id: string;
      tenant_id: string;
    }[],
  ) {
    return this.bulkSvc.bulkEnroll(enrollments);
  }

  bulkEnrollStudents(
    studentIds: string[],
    classSectionId: string,
    gradeLevelId: string,
    academicYearId: string,
    tenantId: string,
  ) {
    return this.bulkSvc.bulkEnrollStudents(
      studentIds,
      classSectionId,
      gradeLevelId,
      academicYearId,
      tenantId,
    );
  }

  promote(
    tenantId: string,
    fromClassSectionId: string,
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    return this.promotionsSvc.promote(
      tenantId,
      fromClassSectionId,
      toClassSectionId,
      toGradeLevelId,
      academicYearId,
    );
  }

  batchPromote(
    tenantId: string,
    enrollmentIds: string[],
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    return this.promotionsSvc.batchPromote(
      tenantId,
      enrollmentIds,
      toClassSectionId,
      toGradeLevelId,
      academicYearId,
    );
  }

  batchWithdraw(tenantId: string, enrollmentIds: string[], reason: string) {
    return this.bulkSvc.batchWithdraw(tenantId, enrollmentIds, reason);
  }
}
