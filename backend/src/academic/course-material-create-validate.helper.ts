import {
  classifyMaterialSource,
  validateExternalResource,
  validateMaterialAnchor,
  type MaterialSourceKind,
} from '../common/graph-lms-content-policy-helper';
import { lmsRefusalToException } from '../lms/lms-content-refusal.helper';
import { loadExternalRegistry } from '../lms/lms-content-config.helper';
import type { PrismaService } from '../prisma/prisma.service';

export interface AcademicMaterialShape {
  course_id?: string;
  class_id?: string;
  subject_id?: string;
  external_url?: string;
  category?: string;
  is_published?: boolean;
}

/**
 * The anchor, source and publication refusals the academic create route shares with
 * POST /lms/materials (FR-005, FR-007, FR-008, FR-009), so this route can no longer
 * create an unanchored, source-less or directly published material. Returns the
 * source kind and the normalised external URL to persist.
 */
export async function assertAcademicMaterialShape(
  prisma: PrismaService,
  params: {
    tenantId: string;
    organizationId: string;
    shape: AcademicMaterialShape;
    hasStoredFile: boolean;
    classOrganizationId: string | null;
    subjectOrganizationId: string | null;
  },
): Promise<{ sourceKind: MaterialSourceKind; externalUrl: string | null }> {
  const { shape } = params;
  const anchor = validateMaterialAnchor({
    ...shape,
    class_organization_id: params.classOrganizationId,
    subject_organization_id: params.subjectOrganizationId,
  });
  if (!anchor.ok) throw lmsRefusalToException(anchor.refusal);
  if (shape.is_published === true) {
    // Publication is the versioned review/publish step, never a create flag.
    throw lmsRefusalToException('PUBLICATION_STATE_INVALID');
  }
  const source = classifyMaterialSource({
    material_type: shape.category ?? 'document',
    has_object: params.hasStoredFile,
    has_external: Boolean(shape.external_url?.trim()),
  });
  if (!source.ok) throw lmsRefusalToException(source.refusal);
  if (source.value === 'object') {
    return { sourceKind: 'object', externalUrl: null };
  }
  const external = validateExternalResource(
    shape.external_url,
    await loadExternalRegistry(prisma, params.tenantId, params.organizationId),
  );
  if (!external.ok) throw lmsRefusalToException(external.refusal);
  return { sourceKind: 'external', externalUrl: external.value.url };
}
