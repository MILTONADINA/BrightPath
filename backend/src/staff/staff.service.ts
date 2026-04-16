import {
  Injectable,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { StaffCoreService } from './staff-core.service';
import { StaffAssignmentsService } from './staff-assignments.service';

@Injectable()
export class StaffService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private readonly core: StaffCoreService,
    private readonly assignments: StaffAssignmentsService,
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

  update(id: string, tenantId: string, data: Prisma.staffUpdateInput) {
    return this.core.update(id, tenantId, data);
  }

  remove(id: string, tenantId: string) {
    return this.core.remove(id, tenantId);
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
