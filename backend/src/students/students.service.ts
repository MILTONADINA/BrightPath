import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { StudentsCoreService } from './students-core.service';
import { StudentsMutationsService } from './students-mutations.service';
import {
  StudentsProfileService,
  CallerContext,
} from './students-profile.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentReadScopeWhere } from '../common/guards/school-scoped-resource.guards';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PageWindow } from '../common/dto/page-window.dto';
import type { StudentRecordPageQueryDto } from './dto/student-record-page-query.dto';
import type { StudentBulkImportEffectIdentity } from './student-bulk-import-effect.helper';

type StudentReadCaller = Pick<
  RoleScopedRequest,
  'organizationScope' | 'authorizedRoles' | 'authorizedRoleRows'
> & { tenantId: string };
interface FindAllOptions {
  userId: string;
  tenantId: string;
  organizationScope?: ActorOrganizationScope;
  authorizedRoleRows?: RoleScopedRequest['authorizedRoleRows'];
  /** INV-AUTHZ-046: granted schools of the admitting operation (grant path only). */
  grantedSchoolIds?: readonly string[];
  /** One school to list, checked against what the caller reads. */
  schoolId?: string;
  search?: string;
  status?: string;
  classId?: string;
  page?: number;
  limit?: number;
  identityOnly?: boolean;
}

@Injectable()
export class StudentsService {
  constructor(
    private readonly coreSvc: StudentsCoreService,
    private readonly mutationsSvc: StudentsMutationsService,
    private readonly profileSvc: StudentsProfileService,
  ) {}

  create(data: CreateStudentDto, userId: string) {
    return this.mutationsSvc.create(data, userId);
  }

  createProvisioned(
    data: CreateStudentDto,
    userId: string,
    profileId: string,
    organizationId: string,
  ) {
    return this.mutationsSvc.create(data, userId, {
      profileId,
      organizationId,
    });
  }

  createInOrganization(
    data: CreateStudentDto,
    userId: string,
    organizationId: string,
    bulkImportEffect?: StudentBulkImportEffectIdentity,
  ) {
    return this.mutationsSvc.create(data, userId, {
      organizationId,
      ...(bulkImportEffect ? { bulkImportEffect } : {}),
    });
  }

  findAll(options?: FindAllOptions) {
    return this.coreSvc.findAll(options);
  }

  findOne(id: string, userId: string, caller: StudentReadCaller) {
    return this.coreSvc.findOne(
      id,
      userId,
      studentReadScopeWhere(caller),
      caller.tenantId,
    );
  }

  update(
    id: string,
    data: UpdateStudentDto,
    userId: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    return this.coreSvc.update(id, data, userId, organizationScope);
  }

  updateStatus(...a: Parameters<StudentsCoreService['updateStatus']>) {
    return this.coreSvc.updateStatus(...a);
  }

  remove(...a: Parameters<StudentsCoreService['remove']>) {
    return this.coreSvc.remove(...a);
  }

  getStats(userId: string, caller: StudentReadCaller) {
    return this.coreSvc.getStats(userId, caller);
  }

  countStudents(
    userId: string,
    caller: StudentReadCaller,
    enrollmentStatus?: string,
  ) {
    return this.coreSvc.countStudents(userId, caller, enrollmentStatus);
  }

  bulkImport(students: unknown[], tenantId: string, userId: string) {
    return this.mutationsSvc.bulkImport(students, tenantId, userId);
  }

  getCertificates(
    studentId: string,
    tenantId: string,
    page?: StudentRecordPageQueryDto,
  ) {
    return this.profileSvc.getCertificates(studentId, tenantId, page);
  }

  getAchievements(
    studentId: string,
    tenantId: string,
    page?: StudentRecordPageQueryDto,
  ) {
    return this.profileSvc.getAchievements(studentId, tenantId, page);
  }

  getCounselingSessions(
    tenantId: string,
    scope: ActorOrganizationScope,
    studentId?: string,
    counselorId?: string,
    window?: PageWindow,
  ) {
    return this.profileSvc.getCounselingSessions(
      tenantId,
      scope,
      studentId,
      counselorId,
      window,
    );
  }

  createCounselingSession(
    data: Omit<Prisma.counseling_sessionsUncheckedCreateInput, 'tenant_id'>,
    userId: string,
    scope: ActorOrganizationScope,
  ) {
    return this.profileSvc.createCounselingSession(data, userId, scope);
  }

  getCoursesCount(studentId: string, tenantId: string) {
    return this.profileSvc.getCoursesCount(studentId, tenantId);
  }

  getByProfile(profileId: string, tenantId: string, caller?: CallerContext) {
    return this.profileSvc.getByProfile(profileId, tenantId, caller);
  }

  getByProfileWithEnrollments(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    return this.profileSvc.getByProfileWithEnrollments(
      profileId,
      tenantId,
      caller,
    );
  }

  getStudentIdByProfile(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    return this.profileSvc.getStudentIdByProfile(profileId, tenantId, caller);
  }
}
