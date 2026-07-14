import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseMaterialDto } from './dto/course-material.dto';

// Roles that may delete ANY course material; a plain teacher may only delete
// their own uploads (hard delete is irreversible).
const PRIVILEGED_MATERIAL_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
];

/**
 * CourseMaterialsService — create/delete operations for course_materials.
 * tenant_id and uploaded_by are always derived from the caller, never the body.
 */
@Injectable()
export class CourseMaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    dto: CreateCourseMaterialDto,
    tenantId: string,
    uploadedBy: string,
  ) {
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }

    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    if (!org) {
      throw new BadRequestException(
        'Organization could not be resolved for tenant',
      );
    }

    if (dto.course_id) {
      const course = await this.prisma.courses.findFirst({
        where: { id: dto.course_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!course) {
        throw new NotFoundException('Course not found');
      }
    }
    if (dto.subject_id) {
      const subject = await this.prisma.subjects.findFirst({
        where: { id: dto.subject_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!subject) {
        throw new NotFoundException('Subject not found');
      }
    }
    if (dto.class_id) {
      const klass = await this.prisma.classes.findFirst({
        where: { id: dto.class_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!klass) {
        throw new NotFoundException('Class not found');
      }
    }

    return this.prisma.course_materials.create({
      data: {
        tenant_id: tenantId,
        organization_id: org.id,
        uploaded_by: uploadedBy,
        title: dto.title,
        description: dto.description ?? null,
        course_id: dto.course_id ?? null,
        subject_id: dto.subject_id ?? null,
        class_id: dto.class_id ?? null,
        material_type: dto.category ?? 'document',
        file_url: dto.file_path ?? null,
        external_url: dto.external_url ?? null,
        file_size_bytes:
          dto.file_size !== undefined ? BigInt(dto.file_size) : null,
        visibility: dto.is_published ? 'students_only' : 'private',
        updated_at: new Date(),
      },
    });
  }

  async remove(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const existing = await this.prisma.course_materials.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true, uploaded_by: true },
    });
    if (!existing) {
      throw new NotFoundException('Course material not found');
    }
    // Object-level authz: a plain teacher may only delete a material THEY
    // uploaded (this is a HARD, irreversible delete). Privileged roles bypass.
    const privileged = (roles ?? []).some((r) =>
      PRIVILEGED_MATERIAL_ROLES.includes(r),
    );
    if (userId && !privileged && existing.uploaded_by !== userId) {
      throw new ForbiddenException(
        'You can only delete a course material you uploaded',
      );
    }
    await this.prisma.course_materials.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    return { success: true };
  }
}
