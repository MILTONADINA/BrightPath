import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilesScanService } from '../files/files-scan.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { authorizeLmsRefs } from './lms-refs-guard';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import {
  mapCreatedCourseMaterial,
  resolveMaterialOrganizationId,
} from './lms-material-create.helper';
import { createMaterialWithFile } from './material-evidence.helper';

/** Portal-facing course-material shape (BigInt→number, dates as ISO). */
export interface CourseMaterialView {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  title: string;
  description: string | null;
  material_type: string;
  /** Always null: the stored key never leaves the backend (INV-STORAGE-006). */
  file_url: null;
  /** A stored file exists — download it via GET /lms/materials/:id/download. */
  has_file: boolean;
  external_url: string | null;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  uploaded_by: string;
  visibility: string;
  display_order: number | null;
  created_at: string;
  updated_at: string;
}

/**
 * LmsMaterialsCreateService — create a course-material metadata row. A file
 * is the caller's own usable canonical upload named by opaque id and bound to
 * the material in its create transaction (INV-STORAGE-006); this service
 * never writes bytes or mints a public URL. Tenant and organization are
 * ALWAYS resolved from the JWT subject, never the client. course_materials
 * does not soft-delete, so there is no deleted_at filter.
 */
@Injectable()
export class LmsMaterialsCreateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scan: FilesScanService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** POST /lms/materials — persist a course-material metadata row. */
  async create(
    userId: string,
    dto: CreateCourseMaterialDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<CourseMaterialView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const visibility = dto.visibility ?? 'students_only';
    const audienceCount =
      Number(Boolean(dto.class_id)) + Number(Boolean(dto.course_id));
    if (visibility !== 'draft' && audienceCount !== 1) {
      throw new BadRequestException(
        'Published material must target exactly one class or course',
      );
    }
    // R67: FK-validate course/subject/class against the caller's tenant before
    // the write. Service role bypasses RLS, so an unvalidated client FK could
    // reference another tenant's row (tenant-isolation break); mirrors the
    // sibling academic/course-materials.service.ts findFirst-in-tenant checks.
    const authorization = await authorizeLmsRefs(
      this.prisma,
      tenantId,
      {
        course_id: dto.course_id,
        subject_id: dto.subject_id,
        class_id: dto.class_id,
      },
      authorizedRoleRows,
      LMS_MATERIAL_AUTHOR_ROLES,
    );
    const organizationId = await resolveMaterialOrganizationId(
      this.prisma,
      tenantId,
      authorization.organizationId,
    );
    const created = await createMaterialWithFile(this.prisma, this.scan, {
      tenantId,
      userId,
      fileId: dto.file_id,
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        uploaded_by: userId,
        title: dto.title,
        description: dto.description ?? null,
        material_type: dto.material_type,
        external_url: dto.external_url ?? null,
        course_id: dto.course_id ?? null,
        subject_id: dto.subject_id ?? null,
        class_id: dto.class_id ?? null,
        visibility,
        file_size_bytes:
          dto.file_size_bytes == null ? null : BigInt(dto.file_size_bytes),
        duration_seconds: dto.duration_seconds ?? null,
        display_order: dto.display_order ?? null,
      },
    });
    return mapCreatedCourseMaterial(created);
  }
}
