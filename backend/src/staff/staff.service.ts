import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { AuditService } from '../audit/audit.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffCoreService } from './staff-core.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { refuseInPlaceCompensation } from './staff-update.helper';

@Injectable()
export class StaffService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private readonly core: StaffCoreService,
    private readonly assignments: StaffAssignmentsService,
    private readonly flags: FeatureFlagsService,
  ) {}

  create(createStaffDto: CreateStaffDto, creatorId: string, tenantId?: string) {
    return this.core.create(createStaffDto, creatorId, tenantId);
  }

  getStats(tenantId: string) {
    return this.core.getStats(tenantId);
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
  }) {
    return this.core.findAll(params);
  }

  findOne(id: string, tenantId: string) {
    return this.core.findOne(id, tenantId);
  }

  async update(id: string, tenantId: string, dto: UpdateStaffDto) {
    await refuseInPlaceCompensation(this.flags, tenantId, dto);
    return this.core.update(id, tenantId, dto);
  }

  remove(id: string, tenantId: string, actorUserId: string) {
    return this.core.remove(id, tenantId, actorUserId);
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
