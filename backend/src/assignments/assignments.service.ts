import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import {
  assertAssignmentRefsInTenant,
  dedupeOrCreateAssignment,
} from './assignment-tenant-guard';
import { findAssignmentById, listAssignments } from './assignment-read.helper';
import type { AssignmentListPage } from './assignment-read.helper';
import { resolveAssignmentEffectiveRoles } from './assignment-organization-scope.helper';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import { listParentChildAssignments } from './assignment-parent-read.helper';
import {
  ASSIGNMENT_MUTATE_ROLES,
  removeScopedAssignment,
  updateScopedAssignment,
  verifyAssignmentOwnership,
} from './assignment-write.helper';
import {
  LMS_ASSIGNMENT_METADATA_SELECT,
  requireAssignmentMetadataSchema,
} from './assignment-pending-schema.helper';

@Injectable()
export class AssignmentsService {
  private readonly logger = new Logger(AssignmentsService.name);

  constructor(
    private prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  async create(
    createAssignmentDto: CreateAssignmentDto,
    tenantId: string,
    userId: string,
    roles: string[] = [],
  ) {
    // R10-06: FK-validate course/class/subject against caller tenant pre-write.
    await assertAssignmentRefsInTenant(this.prisma, tenantId, {
      course_id: createAssignmentDto.course_id,
      class_id: createAssignmentDto.class_section_id,
      subject_id: createAssignmentDto.subject_id,
      term_id: createAssignmentDto.term_id,
    });
    const effectiveRoles = await resolveAssignmentEffectiveRoles(
      this.prisma,
      tenantId,
      createAssignmentDto.class_section_id ?? null,
      userId,
      roles,
      ASSIGNMENT_MUTATE_ROLES,
    );
    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment: {
        created_by: null,
        class_id: createAssignmentDto.class_section_id,
        subject_id: createAssignmentDto.subject_id ?? null,
      },
      userId,
      roles: effectiveRoles,
    });
    // Idempotency: a double-submit of the create form (no X-Idempotency-Key)
    // must not duplicate the assignment — returns the existing row on a hit.
    return dedupeOrCreateAssignment(
      this.prisma,
      tenantId,
      userId,
      createAssignmentDto,
    );
  }

  async findAll(
    tenantId: string,
    courseId?: string,
    classId?: string,
    termId?: string,
    status?: string,
    roles?: string[],
    userId?: string,
    page?: AssignmentListPage,
  ) {
    // Filter build + draft-visibility gate + response shaping live in
    // assignment-read.helper.ts (tenant_id stays in the WHERE there).
    return listAssignments(
      this.prisma,
      tenantId,
      courseId,
      classId,
      termId,
      status,
      roles,
      userId,
      page,
    );
  }

  async findOne(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    // Object-level auth on the embedded submissions + the same draft-hide as
    // findAll — see assignment-read.helper.ts.
    return findAssignmentById(this.prisma, id, tenantId, userId, roles);
  }

  findForChild(tenantId: string, studentId: string) {
    return listParentChildAssignments(this.prisma, tenantId, studentId);
  }

  async update(
    id: string,
    tenantId: string,
    updateAssignmentDto: UpdateAssignmentDto,
    userId?: string,
    roles?: string[],
  ) {
    return updateScopedAssignment(
      this.prisma,
      id,
      tenantId,
      updateAssignmentDto,
      userId,
      roles,
    );
  }

  /**
   * Feature 64 FR-001: publishing is an immutable version + server-derived audience written by
   * LmsAssignmentPublicationService (POST /assignments/:id/publications). The legacy
   * is_published flag flip without a version is retired: this path never writes, and the
   * route is denied by LmsJourneyAdmissionGuard before it is reached.
   */
  publish(_id: string, _tenantId: string, _userId?: string): Promise<never> {
    return Promise.reject(
      new DomainException(
        ErrorCode.LMS_ASSIGNMENT_LEGACY_PATH_DENIED,
        'Publishing without a version is retired; use POST /assignments/:id/publications.',
      ),
    );
  }

  async close(id: string, tenantId: string, userId?: string, roles?: string[]) {
    const existing = await verifyAssignmentOwnership(
      this.prisma,
      id,
      tenantId,
      userId,
      roles,
    );
    // No 'closed' state in the schema; closing simply unpublishes.
    return requireAssignmentMetadataSchema(() =>
      this.prisma.lms_assignments.update({
        where: { id, tenant_id: tenantId, class_id: existing.class_id },
        data: { is_published: false },
        select: LMS_ASSIGNMENT_METADATA_SELECT,
      }),
    );
  }

  async remove(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    return removeScopedAssignment(
      this.prisma,
      this.supabase,
      this.logger,
      id,
      tenantId,
      userId,
      roles,
    );
  }
}
