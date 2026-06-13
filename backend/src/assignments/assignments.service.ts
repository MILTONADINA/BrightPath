import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { Prisma } from '@prisma/client';
import {
  assertAssignmentMutator,
  assertAssignmentRefsInTenant,
} from './assignment-tenant-guard';
import { assertAssignmentHasNoSubmissions } from './assignment-delete-guard';

@Injectable()
export class AssignmentsService {
  constructor(private prisma: PrismaService) {}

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
    return this.prisma.lms_assignments.create({
      data: {
        tenant_id: tenantId,
        course_id: createAssignmentDto.course_id,
        class_id: createAssignmentDto.class_section_id,
        subject_id: createAssignmentDto.subject_id,
        title: createAssignmentDto.title,
        description: createAssignmentDto.description,
        instructions: createAssignmentDto.instructions,
        due_date: createAssignmentDto.due_date,
        max_score: createAssignmentDto.total_points,
        created_by: userId,
        // lms_assignments has no `status` column — publication state is the
        // boolean is_published (the read layer maps it back to status).
        is_published: createAssignmentDto.status === 'published',
      } as Prisma.lms_assignmentsUncheckedCreateInput,
    });
  }

  async findAll(
    tenantId: string,
    courseId?: string,
    classId?: string,
    termId?: string,
    status?: string,
  ) {
    const where: Prisma.lms_assignmentsWhereInput = {
      tenant_id: tenantId,
    };

    if (courseId) where.course_id = courseId;
    if (classId) where.class_id = classId;
    // termId is not a column on lms_assignments. status maps to is_published.
    if (status) {
      if (status === 'published') where.is_published = true;
      if (status === 'draft') where.is_published = false;
    }

    const assignments = await this.prisma.lms_assignments.findMany({
      where,
      include: {
        courses: true,
        classes: true,
        users: { select: { id: true, first_name: true, last_name: true } }, // Created by
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    return assignments.map((a) => ({
      ...a,
      status: a.is_published ? 'published' : 'draft', // Map back
      created_by_profile: a.users
        ? {
            id: a.users.id,
            full_name: `${a.users.first_name} ${a.users.last_name}`,
          }
        : null,
    }));
  }

  async findOne(id: string, tenantId: string) {
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        courses: true,
        classes: true,
        users: { select: { id: true, first_name: true, last_name: true } },
        assignment_submissions: true, // simplified
      },
    });

    if (!assignment) return null;

    return {
      ...assignment,
      status: assignment.is_published ? 'published' : 'draft',
      created_by_profile: assignment.users
        ? {
            id: assignment.users.id,
            full_name: `${assignment.users.first_name} ${assignment.users.last_name}`,
          }
        : null,
    };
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
    await this.verifyOwnership(id, tenantId, userId, roles);
    // R10-06: re-pointing class_id at a foreign tenant is the same FK hole.
    await assertAssignmentRefsInTenant(this.prisma, tenantId, {
      class_id: updateAssignmentDto.class_section_id,
    });
    return this.prisma.lms_assignments.update({
      where: { id },
      data: {
        title: updateAssignmentDto.title,
        description: updateAssignmentDto.description,
        instructions: updateAssignmentDto.instructions,
        due_date: updateAssignmentDto.due_date,
        class_id: updateAssignmentDto.class_section_id,
        max_score: updateAssignmentDto.total_points,
        // Map status → is_published (the real column); skip when not provided.
        ...(updateAssignmentDto.status !== undefined
          ? { is_published: updateAssignmentDto.status === 'published' }
          : {}),
      },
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
    // R20-02: lms_assignments hard-deletes and cascade-wipes
    // assignment_submissions (onDelete: Cascade, no deleted_at). Block the
    // delete when submitted/graded student work would be destroyed.
    await assertAssignmentHasNoSubmissions(this.prisma, id, tenantId);
    return this.prisma.lms_assignments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
