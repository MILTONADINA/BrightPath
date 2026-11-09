import { Injectable } from '@nestjs/common';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { EnrollmentUpdateInput } from './enrollment-update-input';
import type {
  EnrollmentCreateInput,
  EnrollmentFilters,
} from './enrollment-filters';
import type { StudentListReader } from '../common/student-list-scope.helper';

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
    reader: StudentListReader,
    filters?: EnrollmentFilters,
  ) {
    return this.listsSvc.findAll(tenantId, reader, filters);
  }

  // INV-TENANCY-013: the second argument of these reads is `readScope`, the
  // route's `studentReadScopeWhere(req)` (a school predicate; `{}` only for a
  // guardian/self reader). It has no default - the signature is the delegate's.
  findByStudent(...a: Parameters<EnrollmentsListsService['findByStudent']>) {
    return this.listsSvc.findByStudent(...a);
  }

  findByStudentDetailed(
    ...a: Parameters<EnrollmentsListsService['findByStudentDetailed']>
  ) {
    return this.listsSvc.findByStudentDetailed(...a);
  }

  findByClass(...a: Parameters<EnrollmentsListsService['findByClass']>) {
    return this.listsSvc.findByClass(...a);
  }

  findByClassDetailed(
    ...a: Parameters<EnrollmentsListsService['findByClassDetailed']>
  ) {
    return this.listsSvc.findByClassDetailed(...a);
  }

  getClassStats(...a: Parameters<EnrollmentsQueryService['getClassStats']>) {
    return this.querySvc.getClassStats(...a);
  }

  getActiveCount(...a: Parameters<EnrollmentsQueryService['getActiveCount']>) {
    return this.querySvc.getActiveCount(...a);
  }

  findOne(...a: Parameters<EnrollmentsQueryService['findOne']>) {
    return this.querySvc.findOne(...a);
  }

  getStats(
    tenantId: string,
    reader: StudentListReader,
    academicYearId?: string,
  ) {
    return this.querySvc.getStats(tenantId, reader, academicYearId);
  }

  /** Read route: the student's school is part of the query. */
  checkExisting(
    tenantId: string,
    reader: StudentListReader,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    status?: string,
  ) {
    return this.querySvc.checkExistingInScope(
      tenantId,
      reader,
      studentId,
      classSectionId,
      academicYearId,
      status,
    );
  }

  create(data: EnrollmentCreateInput, actorId?: string | null) {
    return this.mutationsSvc.create(data, actorId);
  }

  update(tenantId: string, id: string, updates: EnrollmentUpdateInput) {
    return this.mutationsSvc.update(tenantId, id, updates);
  }

  delete(tenantId: string, id: string, actorId?: string | null) {
    return this.mutationsSvc.delete(tenantId, id, actorId);
  }

  withdraw(
    tenantId: string,
    id: string,
    reason: string,
    actorId?: string | null,
  ) {
    return this.mutationsSvc.withdraw(tenantId, id, reason, actorId);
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

  complete(tenantId: string, id: string, actorId?: string | null) {
    return this.mutationsSvc.complete(tenantId, id, actorId);
  }

  bulkEnroll(enrollments: Omit<EnrollmentCreateInput, 'enrollment_date'>[]) {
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
