import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { safeContentType } from '../common/safe-content-type';
import { assertLmsRefsInTenant } from './lms-refs-guard';
// Shared with the delete path — the object removed there MUST be this object.
import { LMS_MATERIAL_STORAGE_BUCKET as STORAGE_BUCKET } from './lms-material-object-delete.helper';

/** 50 MB upload ceiling (DoS guard, matches the documents feature budget). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Minimal multipart-file shape (avoids a hard @types/multer dependency). */
export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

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
  file_url: string | null;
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
 * LmsMaterialsCreateService — create a course-material metadata row and stream
 * raw multipart bytes into the tenant-scoped `uploads` bucket. Tenant and
 * organization are ALWAYS resolved from the JWT subject, never the client.
 * course_materials does not soft-delete, so there is no deleted_at filter.
 */
@Injectable()
export class LmsMaterialsCreateService {
  private readonly logger = new Logger(LmsMaterialsCreateService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Resolve the caller's organization within the tenant, or null. */
  private async organization(tenantId: string): Promise<string | null> {
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
      orderBy: { created_at: 'asc' },
    });
    return org?.id ?? null;
  }

  private assertFile(
    file?: UploadedFileLike,
  ): asserts file is UploadedFileLike {
    if (!file?.buffer) throw new BadRequestException('No file provided');
    if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File exceeds the 50MB limit');
    }
  }

  private safeName(name: string): string {
    const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    return cleaned || 'file';
  }

  /** POST /lms/materials/upload — store bytes, return the storage URL. */
  async uploadFile(
    userId: string,
    file?: UploadedFileLike,
  ): Promise<{ url: string }> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    if (!tenantId) {
      throw new BadRequestException('User is not associated with a tenant');
    }
    const path = `${tenantId}/lms-materials/${randomUUID()}-${this.safeName(file.originalname)}`;
    const client = this.supabase.getClient();
    const { error } = await client.storage
      .from(STORAGE_BUCKET)
      .upload(path, file.buffer, {
        // SECURITY: sanitise the stored Content-Type — `uploads` is public, so a
        // script-capable type (text/html, svg) would execute inline on the
        // storage origin (stored XSS). Downgrade to octet-stream at rest.
        contentType: safeContentType(file.mimetype),
        upsert: false,
      });
    if (error) {
      this.logger.warn(`Storage upload failed for "${path}": ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to store the uploaded file',
      );
    }
    const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return { url: data.publicUrl };
  }

  /** POST /lms/materials — persist a course-material metadata row. */
  async create(
    userId: string,
    dto: CreateCourseMaterialDto,
  ): Promise<CourseMaterialView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const organizationId = await this.organization(tenantId);
    if (!organizationId) {
      throw new BadRequestException('No organization exists for this tenant');
    }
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
    await assertLmsRefsInTenant(this.prisma, tenantId, {
      course_id: dto.course_id,
      subject_id: dto.subject_id,
      class_id: dto.class_id,
    });
    const created = await this.prisma.course_materials.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        uploaded_by: userId,
        title: dto.title,
        description: dto.description ?? null,
        material_type: dto.material_type,
        file_url: dto.file_url ?? null,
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
    return {
      id: created.id,
      tenant_id: created.tenant_id,
      organization_id: created.organization_id,
      course_id: created.course_id,
      subject_id: created.subject_id,
      class_id: created.class_id,
      title: created.title,
      description: created.description,
      material_type: created.material_type,
      file_url: created.file_url,
      external_url: created.external_url,
      file_size_bytes:
        created.file_size_bytes == null
          ? null
          : Number(created.file_size_bytes),
      duration_seconds: created.duration_seconds,
      uploaded_by: created.uploaded_by,
      visibility: created.visibility || 'students_only',
      display_order: created.display_order,
      created_at: created.created_at.toISOString(),
      updated_at: created.updated_at.toISOString(),
    };
  }
}
