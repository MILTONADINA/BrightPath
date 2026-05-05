import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';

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
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private readonly querySvc: EnrollmentsQueryService,
    private readonly mutationsSvc: EnrollmentsMutationsService,
  ) {}

  // ============================================
  // FETCH ENROLLMENTS
  // ============================================

  findAll(tenantId: string, filters?: EnrollmentFilters) {
    return this.querySvc.findAll(tenantId, filters);
  }

  findByStudent(tenantId: string, studentId: string) {
    return this.querySvc.findByStudent(tenantId, studentId);
  }

  findByStudentDetailed(tenantId: string, studentId: string) {
    return this.querySvc.findByStudentDetailed(tenantId, studentId);
  }

  findByClass(tenantId: string, classSectionId: string, status = 'enrolled') {
    return this.querySvc.findByClass(tenantId, classSectionId, status);
  }

  findByClassDetailed(
    tenantId: string,
    classSectionId: string,
    status = 'enrolled',
  ) {
    return this.querySvc.findByClassDetailed(tenantId, classSectionId, status);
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

  getStats(tenantId: string, academicYearId?: string) {
    return this.querySvc.getStats(tenantId, academicYearId);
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

  update(tenantId: string, id: string, updates: { status?: string }) {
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
    return this.mutationsSvc.bulkEnroll(enrollments);
  }

  bulkEnrollStudents(
    studentIds: string[],
    classSectionId: string,
    gradeLevelId: string,
    academicYearId: string,
    tenantId: string,
  ) {
    return this.mutationsSvc.bulkEnrollStudents(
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
    return this.mutationsSvc.promote(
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
    return this.mutationsSvc.batchPromote(
      tenantId,
      enrollmentIds,
      toClassSectionId,
      toGradeLevelId,
      academicYearId,
    );
  }

  batchWithdraw(tenantId: string, enrollmentIds: string[], reason: string) {
    return this.mutationsSvc.batchWithdraw(tenantId, enrollmentIds, reason);
  }
}
