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
import { assertAcademicMaterialShape } from './course-material-create-validate.helper';
import { resolveAcademicMaterialAnchors } from './course-material-anchors.helper';
import {
  assertMaterialNeverPublished,
  discardDraftMaterial,
} from '../lms/lms-material-discard.helper';
import { assertCourseMaterialOwner } from './course-material-ownership.helper';
import {
  assertScopeCoversOrganization,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
  resolveActorRoleRows,
} from '../common/organization-scope.helper';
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

    const anchors = await resolveAcademicMaterialAnchors(
      this.prisma,
      tenantId,
      uploadedBy,
      dto,
    );
    const materialOrganizationId = anchors.materialOrganizationId;

    // FR-005/FR-007/FR-008/FR-009: the same anchor, source and publication
    // refusals as POST /lms/materials, before any upload or row exists.
    const shape = await assertAcademicMaterialShape(this.prisma, {
      tenantId,
      organizationId: materialOrganizationId,
      shape: dto,
      hasStoredFile: Boolean(file),
      classOrganizationId: anchors.classOrganizationId,
      subjectOrganizationId: anchors.subjectOrganizationId,
    });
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
            external_url: shape.externalUrl,
            source_kind: shape.sourceKind,
            file_size_bytes: fileSize != null ? BigInt(fileSize) : null,
            // Never published on create: publication_state defaults to 'draft'.
            visibility: 'private',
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
        publication_state: true,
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
    // FR-009: ever-published history is retained (409); only a draft is discarded.
    const target = { ...existing, tenant_id: tenantId };
    await assertMaterialNeverPublished(this.prisma, target);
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
    await discardDraftMaterial(this.prisma, target, userId);
    return { success: true };
  }
}
