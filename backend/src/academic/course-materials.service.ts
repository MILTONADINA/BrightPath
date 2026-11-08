import {
  Logger,
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { removeMaterialStorageObject } from '../lms/lms-material-object-delete.helper';
import {
  assertMaterialUploadFile,
  withStoredMaterialFile,
  type MaterialUploadFile,
} from '../lms/lms-material-upload.helper';
import { AcademicCreateCourseMaterialDto } from './dto/course-material.dto';
import { assertCourseMaterialOwner } from './course-material-ownership.helper';
import {
  assertScopeCoversOrganization,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
  resolveActorRoleRows,
} from '../common/organization-scope.helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { ACADEMIC_COURSE_MATERIAL_WRITE_ROLES } from './academic-course-material-policy.roles';

/**
 * CourseMaterialsService — create/delete operations for course_materials.
 * tenant_id and uploaded_by are always derived from the caller, never the body.
 */
@Injectable()
export class CourseMaterialsService {
  private readonly logger = new Logger(CourseMaterialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  async create(
    dto: AcademicCreateCourseMaterialDto,
    tenantId: string,
    uploadedBy: string,
    file?: MaterialUploadFile,
  ) {
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }
    // INV-STORAGE-003: a course material's Storage key is server-minted, never
    // client-chosen. Persisting a client key let the uploader later purge that
    // object (remove() deletes file_url). Links go in external_url; bytes go in
    // the multipart `file` field, and the server mints the key.
    if (dto.file_path !== undefined && dto.file_path !== null) {
      throw new BadRequestException(
        'file_path is not accepted on course materials: Storage keys are server-minted. Send a multipart file, or use external_url for a link.',
      );
    }
    if (file) assertMaterialUploadFile(file);

    let organizationId: string | undefined;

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
        select: { id: true, organization_id: true },
      });
      if (!klass) {
        throw new NotFoundException('Class not found');
      }
      const rows = roleRowsAuthorizingCapabilities(
        await resolveActorRoleRows(this.prisma, tenantId, uploadedBy),
        ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
      );
      if (rows.length === 0) {
        throw new ForbiddenException('No role row authorizes course materials');
      }
      assertScopeCoversOrganization(
        scopeFromRoleRows(rows),
        klass.organization_id,
        'the material school',
      );
      organizationId = klass.organization_id;
    }
    const materialOrganizationId =
      organizationId ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        uploadedBy,
        ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
      ));

    // A stored file's size is measured by the server; the client's file_size
    // is only used for link rows (no file).
    const fileSize = file ? file.size : dto.file_size;
    return withStoredMaterialFile({
      client: this.supabase.getClient(),
      logger: this.logger,
      tenantId,
      file,
      persist: (storedKey) =>
        this.prisma.course_materials.create({
          data: {
            tenant_id: tenantId,
            organization_id: materialOrganizationId,
            uploaded_by: uploadedBy,
            title: dto.title,
            description: dto.description ?? null,
            course_id: dto.course_id ?? null,
            subject_id: dto.subject_id ?? null,
            class_id: dto.class_id ?? null,
            material_type: dto.category ?? 'document',
            // Only a server-minted key is ever persisted (INV-STORAGE-003).
            file_url: storedKey,
            external_url: dto.external_url ?? null,
            file_size_bytes: fileSize != null ? BigInt(fileSize) : null,
            visibility: dto.is_published ? 'students_only' : 'private',
            updated_at: new Date(),
          },
        }),
    });
  }

  async remove(
    id: string,
    tenantId: string,
    userId?: string,
    _roles?: string[],
  ) {
    const existing = await this.prisma.course_materials.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        organization_id: true,
        uploaded_by: true,
        file_url: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('Course material not found');
    }
    if (!userId) throw new ForbiddenException('Caller identity is required');
    const roleRows = await resolveActorRoleRows(this.prisma, tenantId, userId);
    const authorRows = roleRowsAuthorizingCapabilities(
      roleRows,
      ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
    );
    if (authorRows.length === 0) {
      throw new ForbiddenException('No role row authorizes course materials');
    }
    assertScopeCoversOrganization(
      scopeFromRoleRows(authorRows),
      existing.organization_id,
      'the material school',
    );
    // Object-level authz: a plain teacher may only delete a material THEY
    // uploaded (this is a HARD, irreversible delete). Privileged roles bypass.
    assertCourseMaterialOwner(
      existing.uploaded_by,
      userId,
      rolesEffectiveInOrganization(roleRows, existing.organization_id),
    );
    // Bytes FIRST, row second — the same order the LMS route uses on this very
    // table (lms-materials.controller.ts). Dropping the row first orphans the
    // object with nothing left pointing at it, so a "deleted" material stayed
    // readable at its public URL forever. Purging first also fails closed: if
    // the object cannot be removed this throws and the row survives, leaving a
    // material that is still visible rather than one that is silently leaked.
    await removeMaterialStorageObject({
      client: this.supabase.getClient(),
      logger: this.logger,
      fileUrl: existing.file_url,
      tenantId,
      materialId: id,
    });
    await this.prisma.course_materials.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    return { success: true };
  }
}
