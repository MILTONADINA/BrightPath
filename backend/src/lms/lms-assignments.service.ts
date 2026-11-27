import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../assignments/assignment-pending-schema.helper';
import { CreateLmsAssignmentDto } from './dto/create-lms-assignment.dto';
import { UpdateLmsAssignmentDto } from './dto/update-lms-assignment.dto';
import { assertAssignmentMutator } from '../assignments/assignment-tenant-guard';
import { authorizeLmsRefs } from './lms-refs-guard';
import {
  mapAssignment,
  mapSubmission,
  type LmsAssignmentView,
  type LmsSubmissionView,
} from './lms-assignment.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { assertCallerCanMutateAssessment } from '../assessments/assessment-ownership';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';
import {
  buildLmsAssignmentUpdateData,
  mergeLmsAssignmentRefs,
} from './lms-assignment-write-data.helper';
import { createLmsAssignmentDraft } from './lms-assignment-create.helper';
import {
  isModelAssignment,
  updateLmsAssignmentDraft,
} from './lms-assignment-update.helper';

/**
 * LmsAssignmentsService — create/update LMS assignments and resolve the
 * caller's own submission. Tenant + student are always derived from the JWT,
 * never from the client. lms_assignments/assignment_submissions do not
 * soft-delete, so there is no deleted_at filter.
 *
 * New assignments are model assignments (one delivery anchor, versioned policy at
 * publication). Rows written before the model (anchor_kind 'legacy') keep their
 * pre-model edit path until they are repaired or retired.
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

  /** Create a draft assignment on exactly one delivery anchor (US-65.1). */
  async create(
    userId: string,
    dto: CreateLmsAssignmentDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<LmsAssignmentView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    return createLmsAssignmentDraft(
      this.prisma,
      tenantId,
      userId,
      dto,
      authorizedRoleRows,
    );
  }

  /** Update an assignment after re-asserting tenant ownership. */
  async update(
    userId: string,
    id: string,
    dto: UpdateLmsAssignmentDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<LmsAssignmentView> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Assignment not found');
    const existing = await this.prisma.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        created_by: true,
        course_id: true,
        course_offering_id: true,
        subject_id: true,
        class_id: true,
        anchor_kind: true,
        lifecycle_state: true,
        assignment_version: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('Assignment not found');
    }
    if (isModelAssignment(existing)) {
      return updateLmsAssignmentDraft(
        this.prisma,
        tenantId,
        userId,
        existing,
        dto,
        authorizedRoleRows,
      );
    }
    // Legacy row: object-level authz — a plain teacher may only modify their OWN
    // assignment (created_by), exactly like the parallel /assignments PATCH path.
    const refs = mergeLmsAssignmentRefs(existing, dto);
    const authorization = await authorizeLmsRefs(
      this.prisma,
      tenantId,
      refs,
      authorizedRoleRows,
      LMS_ASSIGNMENT_AUTHOR_ROLES,
    );
    assertAssignmentMutator(
      existing.created_by,
      userId,
      authorization.effectiveRoles,
    );
    await assertCallerCanMutateAssessment(
      this.prisma,
      { class_section_id: refs.class_id, subject_id: refs.subject_id },
      tenantId,
      { userId, roles: authorization.effectiveRoles },
    );
    const changed = await this.prisma.lms_assignments.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        created_by: existing.created_by,
        course_id: existing.course_id,
        course_offering_id: existing.course_offering_id,
        subject_id: existing.subject_id,
        class_id: existing.class_id,
      },
      data: await buildLmsAssignmentUpdateData(this.prisma, tenantId, dto),
    });
    if (changed.count !== 1) {
      throw new ConflictException(
        'Assignment scope changed while it was being updated',
      );
    }
    const updated = await this.prisma.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId, ...refs },
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
    if (!updated)
      throw new ConflictException('Assignment update was not found');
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
