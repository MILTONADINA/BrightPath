import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { materialStorageKey } from './lms-material-object-delete.helper';
import type { MaterialUploadFile } from './lms-material-upload.helper';
import { lmsFilesDisabledError } from './lms-files-off.guard';
import { assertLmsVideoContract } from './lms-video-contract.guard';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { mapCreatedCourseMaterial } from './lms-material-create.helper';
import { validateMaterialForCreate } from './lms-material-create-validate.helper';
import { persistDraftMaterial } from './lms-material-create-persist.helper';
import { currentStaffAuthorityVersion } from './lms-staff-authority.helper';
import { lmsRefusalToException } from './lms-content-refusal.helper';
import { classifyMaterialSource } from './lms-content.helper';

/** Minimal multipart-file shape (see lms-material-upload.helper). */
export type UploadedFileLike = MaterialUploadFile;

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
  category: string | null;
  description_locale: string | null;
  source_kind: string | null;
  publication_state: string;
  publication_version_no: number;
  display_order: number | null;
  created_at: string;
  updated_at: string;
}

/**
 * LmsMaterialsCreateService — create a course-material metadata row. Tenant and
 * organization are ALWAYS resolved from the JWT subject, never the client.
 * course_materials does not soft-delete, so there is no deleted_at filter.
 * Material files are off in release 1 (FR-008/FR-009/US-66.5): no bytes are
 * stored and no persisted public URL is ever returned.
 */
@Injectable()
export class LmsMaterialsCreateService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * POST /lms/materials/upload — files off in release 1. Unreachable behind
   * LmsFilesOffGuard; denies again here before any read or storage call.
   */
  uploadFile(_userId: string, _file?: UploadedFileLike): Promise<never> {
    return Promise.reject(lmsFilesDisabledError());
  }

  /** POST /lms/materials — validate, then persist a DRAFT material with its first version. */
  async create(
    userId: string,
    dto: CreateCourseMaterialDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<CourseMaterialView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    assertLmsVideoContract(dto, 'course_material'); // FR-005, before any write
    // FR-008: never neither source, never both, never the wrong kind for the type.
    const source = classifyMaterialSource({
      material_type: dto.material_type,
      has_object: Boolean(dto.file_url?.trim()),
      has_external: Boolean(dto.external_url?.trim()),
    });
    if (!source.ok) throw lmsRefusalToException(source.refusal);
    // INV-STORAGE-003: file_url may never name a Storage key (bare key or
    // uploads-bucket URL): keys are server-minted, and accepting a client one lets
    // the LMS delete path purge that object later.
    if (dto.file_url && materialStorageKey(dto.file_url) !== null) {
      throw new BadRequestException(
        'file_url may not reference a stored file; Storage keys are server-minted. Use external_url for a link.',
      );
    }
    // R67 + FR-005..FR-008: every refusal happens before a row exists.
    const validated = await validateMaterialForCreate(
      this.prisma,
      tenantId,
      dto,
      authorizedRoleRows,
    );
    const authorityVersion = await currentStaffAuthorityVersion(
      this.prisma,
      tenantId,
      userId,
      validated.organizationId,
    );
    if (!authorityVersion)
      throw lmsRefusalToException('PUBLICATION_STAFF_AUTHORITY_STALE');
    const created = await persistDraftMaterial(this.prisma, {
      tenantId,
      userId,
      dto,
      validated,
      authorityVersion,
    });
    return mapCreatedCourseMaterial(created);
  }
}
