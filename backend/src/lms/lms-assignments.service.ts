import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLmsAssignmentDto } from './dto/create-lms-assignment.dto';
import { UpdateLmsAssignmentDto } from './dto/update-lms-assignment.dto';
import { assertAssignmentMutator } from '../assignments/assignment-tenant-guard';
import { assertLmsRefsInTenant } from './lms-refs-guard';
import {
  mapAssignment,
  mapSubmission,
  type LmsAssignmentView,
  type LmsSubmissionView,
} from './lms-assignment.helper';
import { resolveTenantInstant } from '../common/tenant-timezone.util';

/**
 * LmsAssignmentsService — create/update LMS assignments and resolve the
 * caller's own submission. Tenant + student are always derived from the JWT,
 * never from the client. lms_assignments/assignment_submissions do not
 * soft-delete, so there is no deleted_at filter.
 */
@Injectable()
export class LmsAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Create an LMS assignment owned by the caller's tenant. */
  async create(
    userId: string,
    dto: CreateLmsAssignmentDto,
  ): Promise<LmsAssignmentView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    // R67: FK-validate course/course_offering/subject/class in-tenant before the
    // write. Service role bypasses RLS, so an unvalidated client FK could point
    // at another tenant's row — the findAll/findOne include:{courses,classes}
    // join would then leak that foreign tenant's records (cross-tenant read).
    await assertLmsRefsInTenant(this.prisma, tenantId, {
      course_id: dto.course_id,
      course_offering_id: dto.course_offering_id,
      subject_id: dto.subject_id,
      class_id: dto.class_id,
    });
    const created = await this.prisma.lms_assignments.create({
      data: {
        tenant_id: tenantId,
        created_by: userId,
        course_id: dto.course_id ?? null,
        course_offering_id: dto.course_offering_id ?? null,
        subject_id: dto.subject_id ?? null,
        class_id: dto.class_id ?? null,
        title: dto.title,
        description: dto.description,
        instructions: dto.instructions ?? null,
        max_score:
          dto.max_score == null ? undefined : new Prisma.Decimal(dto.max_score),
        due_date: dto.due_date
          ? await resolveTenantInstant(this.prisma, tenantId, dto.due_date)
          : null,
        allow_late_submission: dto.allow_late_submission ?? false,
        late_penalty_percent:
          dto.late_penalty_percent == null
            ? null
            : new Prisma.Decimal(dto.late_penalty_percent),
        is_published: dto.is_published ?? false,
      },
    });
    return mapAssignment(created);
  }

  private async buildUpdateData(
    tenantId: string,
    dto: UpdateLmsAssignmentDto,
  ): Promise<Prisma.lms_assignmentsUncheckedUpdateInput> {
    const data: Prisma.lms_assignmentsUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (dto.course_id !== undefined) data.course_id = dto.course_id;
    if (dto.course_offering_id !== undefined)
      data.course_offering_id = dto.course_offering_id;
    if (dto.subject_id !== undefined) data.subject_id = dto.subject_id;
    if (dto.class_id !== undefined) data.class_id = dto.class_id;
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.instructions !== undefined) data.instructions = dto.instructions;
    if (dto.max_score !== undefined)
      data.max_score = new Prisma.Decimal(dto.max_score);
    if (dto.due_date !== undefined)
      data.due_date = dto.due_date
        ? await resolveTenantInstant(this.prisma, tenantId, dto.due_date)
        : null;
    if (dto.allow_late_submission !== undefined)
      data.allow_late_submission = dto.allow_late_submission;
    if (dto.late_penalty_percent !== undefined)
      data.late_penalty_percent = new Prisma.Decimal(dto.late_penalty_percent);
    if (dto.is_published !== undefined) data.is_published = dto.is_published;
    return data;
  }

  /** Update an assignment after re-asserting tenant ownership. */
  async update(
    userId: string,
    id: string,
    dto: UpdateLmsAssignmentDto,
    roles?: string[],
  ): Promise<LmsAssignmentView> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Assignment not found');
    const existing = await this.prisma.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true, created_by: true },
    });
    if (!existing) {
      throw new NotFoundException('Assignment not found');
    }
    // Object-level authz: a plain teacher may only modify their OWN assignment
    // (created_by). Reuses the same guard the parallel /assignments PATCH path
    // enforces — both mutate the shared lms_assignments table, so without this
    // any teacher could tamper with another's assignment via the /lms route.
    assertAssignmentMutator(existing.created_by, userId, roles);
    // R67: re-pointing any FK at a foreign tenant is the same hole as create.
    await assertLmsRefsInTenant(this.prisma, tenantId, {
      course_id: dto.course_id,
      course_offering_id: dto.course_offering_id,
      subject_id: dto.subject_id,
      class_id: dto.class_id,
    });
    const updated = await this.prisma.lms_assignments.update({
      where: { id },
      data: await this.buildUpdateData(tenantId, dto),
    });
    return mapAssignment(updated);
  }

  /** The caller's own submission for an assignment, or null. */
  async mySubmission(
    userId: string,
    assignmentId: string,
  ): Promise<LmsSubmissionView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) return null;
    const submission = await this.prisma.assignment_submissions.findFirst({
      where: {
        tenant_id: tenantId,
        assignment_id: assignmentId,
        student_id: student.id,
      },
    });
    return submission ? mapSubmission(submission) : null;
  }
}
