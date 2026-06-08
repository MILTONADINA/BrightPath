import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { Prisma } from '@prisma/client';

// Roles allowed to manage ANY assignment in the tenant. A plain teacher may
// only manage assignments they created.
const PRIVILEGED_ASSIGNMENT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
  'exam_officer',
];

@Injectable()
export class AssignmentsService {
  constructor(private prisma: PrismaService) {}

  async create(
    createAssignmentDto: CreateAssignmentDto,
    tenantId: string,
    userId: string,
  ) {
    // created_by is req.user.sub (= public_users.id in this codebase).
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
    // termId is not a column on lms_assignments, so it is not filtered.
    // status is stored as the boolean is_published (no string status column).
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
    if (!assignment) {
      throw new NotFoundException(`Assignment not found`);
    }
    // Object-level authz: a non-privileged caller (plain teacher) may only
    // mutate assignments they created. Privileged roles can manage any.
    const privileged = (roles ?? []).some((r) =>
      PRIVILEGED_ASSIGNMENT_ROLES.includes(r),
    );
    if (userId && !privileged && assignment.created_by !== userId) {
      throw new ForbiddenException('You can only modify your own assignments');
    }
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
    return this.prisma.lms_assignments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
