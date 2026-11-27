import { PrismaService } from '../prisma/prisma.service';
import type { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import type { ValidatedMaterial } from './lms-material-create-validate.helper';
import {
  intentReusedWithDifferentRequest,
  isIntentReplay,
  recordPublicationVersion,
} from './lms-material-publication-record.helper';

/**
 * Persist a validated material as a DRAFT with its first immutable publication
 * version and audit fact in ONE transaction. tenant, school, uploader, source kind
 * and the staff-authority version are server-derived; nothing publishes here.
 * A retried intent_id returns the original material; the same intent bound to a
 * different request is a coded conflict.
 */
export async function persistDraftMaterial(
  prisma: PrismaService,
  params: {
    tenantId: string;
    userId: string;
    dto: CreateCourseMaterialDto;
    validated: ValidatedMaterial;
    authorityVersion: string;
  },
) {
  const { tenantId, userId, dto, validated, authorityVersion } = params;
  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.course_materials.create({
        data: {
          tenant_id: tenantId,
          organization_id: validated.organizationId,
          uploaded_by: userId,
          title: dto.title,
          description: validated.metadata.description,
          description_locale: validated.metadata.description_locale,
          category: validated.metadata.category,
          material_type: dto.material_type,
          source_kind: validated.sourceKind,
          file_url: null,
          external_url: validated.externalUrl,
          course_id: dto.course_id ?? null,
          subject_id: dto.subject_id ?? null,
          class_id: dto.class_id ?? null,
          // Legacy readers keep seeing a draft; the enabled path reads publication_state.
          visibility: 'draft',
          publication_state: 'draft',
          publication_version_no: 1,
          uploader_assignment_version: authorityVersion,
          file_size_bytes:
            dto.file_size_bytes == null ? null : BigInt(dto.file_size_bytes),
          duration_seconds: dto.duration_seconds ?? null,
          display_order: dto.display_order ?? null,
        },
      });
      await recordPublicationVersion(tx, {
        material: row,
        state: 'draft',
        versionNo: 1,
        baseVersionNo: 0,
        actorId: userId,
        authorityVersion,
        reason: 'draft created',
        intentId: dto.intent_id,
      });
      return row;
    });
  } catch (error) {
    if (!dto.intent_id || !isIntentReplay(error)) throw error;
    const prior = await prisma.lms_material_publication_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (
      !prior ||
      prior.actor_id !== userId ||
      prior.state !== 'draft' ||
      prior.version_no !== 1
    ) {
      throw intentReusedWithDifferentRequest();
    }
    const original = await prisma.course_materials.findFirst({
      where: {
        id: prior.material_id,
        tenant_id: tenantId,
        organization_id: prior.organization_id,
      },
    });
    if (!original) throw intentReusedWithDifferentRequest();
    return original;
  }
}
