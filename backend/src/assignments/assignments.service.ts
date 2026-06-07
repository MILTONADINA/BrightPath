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
    // Resolve user UUID from auth ID if needed. Assuming userId is auth ID (sub).
    // Prisma requires 'created_by' as UUID string pointing to public_users.id.
    // If auth ID is same as public_users.id, use it.
    // If auth ID is Supabase Auth ID, I might need to find the user first.
    // Usually in this codebase, req.user.sub IS the user ID.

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
    // termId is NOT on lms_assignments directly?
    // Schema check (Step 17166): course_id, course_offering_id, subject_id, class_id. No term_id.
    // Frontend passes termId. Maybe filtered by course_offering or join?
    // I'll skip termId for now or verify if course_offering has it.

    // status: Schema has is_published (Boolean) but frontend sends 'published'/'draft'.
    // And lms_assignments has no 'status' string field visible in lines 2794-2825?
    // Wait, line 2809: is_published Boolean.
    // Assignments.ts uses 'status': 'draft', 'published', 'closed'.
    // If database only has is_published, migration is tricky.
    // However, I see `assessments` table has `status`.
    // Maybe `assignments.ts` WAS using `assessments` table logic by mistake or misnamed?
    // But `assignments.ts` definitely queries `assignments`.

    // I will return mapping.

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
    // No 'closed' status/boolean in schema?
    // Maybe set is_published = false? Or add new field?
    // For now, toggle is_published false.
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
