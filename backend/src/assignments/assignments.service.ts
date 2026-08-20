import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import {
  assertAssignmentMutator,
  assertAssignmentRefsInTenant,
  buildAssignmentUpdateData,
  dedupeOrCreateAssignment,
} from './assignment-tenant-guard';
import {
  assertAssignmentHasNoSubmissions,
  deleteAssignmentWithoutSubmissions,
} from './assignment-delete-guard';
import { assertMaxScoreNotBelowGradedSubmissions } from './assignment-max-score-guard';
import { findAssignmentById, listAssignments } from './assignment-read.helper';
import { purgeAssignmentAttachments } from './assignment-attachments-purge.helper';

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
  ) {
    // R10-06: FK-validate course/class/subject against caller tenant pre-write.
    await assertAssignmentRefsInTenant(this.prisma, tenantId, {
      course_id: createAssignmentDto.course_id,
      class_id: createAssignmentDto.class_section_id,
      subject_id: createAssignmentDto.subject_id,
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

  private async verifyOwnership(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!assignment) throw new NotFoundException(`Assignment not found`);
    assertAssignmentMutator(assignment.created_by, userId, roles);
    return assignment;
  }

  async update(
    id: string,
    tenantId: string,
    updateAssignmentDto: UpdateAssignmentDto,
    userId?: string,
    roles?: string[],
  ) {
    const existing = await this.verifyOwnership(id, tenantId, userId, roles);
    // R10-06: re-pointing any FK at a foreign tenant is the same hole as create.
    await assertAssignmentRefsInTenant(this.prisma, tenantId, {
      course_id: updateAssignmentDto.course_id,
      class_id: updateAssignmentDto.class_section_id,
      subject_id: updateAssignmentDto.subject_id,
    });
    // Refuse to lower max_score below an already-graded submission.
    await assertMaxScoreNotBelowGradedSubmissions(
      this.prisma,
      id,
      tenantId,
      existing.max_score == null ? null : Number(existing.max_score),
      updateAssignmentDto.total_points,
    );
    return this.prisma.lms_assignments.update({
      where: { id },
      data: buildAssignmentUpdateData(updateAssignmentDto),
    });
  }

  async publish(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    await this.verifyOwnership(id, tenantId, userId, roles);
    return this.prisma.lms_assignments.update({
      where: { id },
      data: { is_published: true },
    });
  }

  async close(id: string, tenantId: string, userId?: string, roles?: string[]) {
    await this.verifyOwnership(id, tenantId, userId, roles);
    // No 'closed' state in the schema; closing simply unpublishes.
    return this.prisma.lms_assignments.update({
      where: { id },
      data: { is_published: false },
    });
  }

  async remove(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    await this.verifyOwnership(id, tenantId, userId, roles);
    // assignment_submissions.assignment_id is ON DELETE CASCADE, so a
    // submission committed between the count and the delete was never counted
    // and is then erased — with both requests reporting success. The P2003
    // branch inside deleteAssignmentWithoutSubmissions cannot catch that: a
    // cascade raises no foreign-key violation. Holding the assignment locked
    // across both statements is the only thing that closes the window.
    return deleteParentWithLockedGuard(
      this.prisma,
      'lms_assignments',
      id,
      tenantId,
      () => new NotFoundException('Assignment not found'),
      async (tx) => {
        await assertAssignmentHasNoSubmissions(tx, id, tenantId);
        // assignment_files.assignment_id has NO foreign key at all, so the
        // attachment rows neither cascade nor block — they are just orphaned,
        // and removeAssignmentFile() 404s once the parent is gone, leaving
        // their public `uploads` objects unpurgeable forever. Purge inside the
        // lock so a storage failure rolls the whole delete back.
        await purgeAssignmentAttachments({
          prisma: tx,
          client: this.supabase.getClient(),
          logger: this.logger,
          assignmentId: id,
          tenantId,
        });
        return deleteAssignmentWithoutSubmissions(tx, id, tenantId);
      },
      // Storage round-trips happen inside this lock; 5s is not enough headroom.
      30_000,
    );
  }
}
