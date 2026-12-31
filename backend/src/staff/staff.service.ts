import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffCoreService } from './staff-core.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { requireActorId } from '../common/require-actor-id';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

@Injectable()
export class StaffService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private readonly core: StaffCoreService,
    private readonly assignments: StaffAssignmentsService,
  ) {}

  create(
    createStaffDto: CreateStaffDto,
    creatorId: string,
    tenantId?: string,
    operationId?: string,
    authorizingRoles?: readonly string[],
    grantedSchool?: string,
  ) {
    return this.core.create(
      createStaffDto,
      creatorId,
      tenantId,
      operationId,
      authorizingRoles,
      grantedSchool,
    );
  }

  async getStats(
    tenantId: string,
    organizationId?: string,
    actorUserId?: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    if (organizationId) {
      await assertOrganizationInTenant(
        this.prisma,
        tenantId,
        organizationId,
        requireActorId(actorUserId),
        ['admin', 'principal', 'deputy_principal'],
      );
    }
    return this.core.getStats(tenantId, organizationId, organizationScope);
  }

  findAll(params: {
    tenantId: string;
    organizationId?: string;
    employmentType?: string;
    employmentStatus?: string;
    department?: string;
    isTeachingStaff?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    organizationScope?: ActorOrganizationScope;
  }) {
    return this.core.findAll(params);
  }

  findOne(
    id: string,
    tenantId: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    return this.core.findOne(id, tenantId, organizationScope);
  }

  update(
    id: string,
    tenantId: string,
    dto: UpdateStaffDto,
    organizationScope?: ActorOrganizationScope,
    actorUserId?: string,
  ) {
    return this.core.update(id, tenantId, dto, organizationScope, actorUserId);
  }

  remove(...args: Parameters<StaffCoreService['remove']>) {
    return this.core.remove(...args);
  }

  assignSubject(data: {
    staffId: string;
    subjectId: string;
    classId: string;
    academicYearId: string;
    isClassTeacher?: boolean;
    tenantId: string;
  }) {
    return this.assignments.assignSubject(data);
  }

  removeSubjectAssignment(assignmentId: string, tenantId: string) {
    return this.assignments.removeSubjectAssignment(assignmentId, tenantId);
  }

  getAssignments(staffId: string, tenantId: string, academicYearId?: string) {
    return this.assignments.getAssignments(staffId, tenantId, academicYearId);
  }
}
