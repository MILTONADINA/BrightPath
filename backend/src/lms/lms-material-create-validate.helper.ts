import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  validateExternalResource,
  validateMaterialAnchor,
  validateMaterialMetadata,
  validateMaterialSource,
  type LmsContentPolicy,
  type MaterialMetadata,
  type MaterialSourceKind,
} from '../common/graph-lms-content-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { authorizeLmsRefs } from './lms-refs-guard';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { lmsRefusalToException } from './lms-content-refusal.helper';
import { resolveMaterialOrganizationId } from './lms-material-create.helper';
import {
  loadExternalRegistry,
  loadLmsContentPolicy,
} from './lms-content-config.helper';
import type { CreateCourseMaterialDto } from './dto/create-course-material.dto';

export interface ValidatedMaterial {
  organizationId: string;
  sourceKind: MaterialSourceKind;
  metadata: MaterialMetadata;
  policy: LmsContentPolicy & { id: string };
  externalUrl: string | null;
}

/**
 * Every refusal of the create path, in the order the spec lists them, BEFORE any
 * row exists: anchor shape (FR-005), tenant/school-bound references and the
 * caller's authority in that school, the school's content policy and metadata
 * (FR-006), one policy-allowed source (FR-008) and, for a link, the approved
 * destination registry (FR-007). Nothing here fetches a URL.
 */
export async function validateMaterialForCreate(
  prisma: PrismaService,
  tenantId: string,
  dto: CreateCourseMaterialDto,
  authorizedRoleRows: readonly ActorRoleRow[],
): Promise<ValidatedMaterial> {
  const shape = validateMaterialAnchor(dto);
  if (!shape.ok) throw lmsRefusalToException(shape.refusal);
  const authorization = await authorizeLmsRefs(
    prisma,
    tenantId,
    {
      course_id: dto.course_id,
      subject_id: dto.subject_id,
      class_id: dto.class_id,
    },
    authorizedRoleRows,
    LMS_MATERIAL_AUTHOR_ROLES,
    {
      crossSchoolError: () => lmsRefusalToException('ANCHOR_CROSS_SCHOOL'),
    },
  );
  const organizationId = await resolveMaterialOrganizationId(
    prisma,
    tenantId,
    authorization.organizationId,
  );
  const policy = await loadLmsContentPolicy(prisma, tenantId, organizationId);
  const metadata = validateMaterialMetadata(dto, policy);
  if (!metadata.ok || !policy) {
    throw lmsRefusalToException(
      metadata.ok ? 'POLICY_NOT_CONFIGURED' : metadata.refusal,
    );
  }
  const source = validateMaterialSource(dto);
  if (!source.ok) throw lmsRefusalToException(source.refusal);
  if (source.value === 'object') {
    // No file lifecycle exists yet (OWNER-FILE-001: files are off in release 1), so
    // no object reference can be an ACCEPTED one; fail closed.
    throw lmsRefusalToException('SOURCE_OBJECT_REFERENCE_INVALID');
  }
  const external = validateExternalResource(
    dto.external_url,
    await loadExternalRegistry(prisma, tenantId, organizationId),
  );
  if (!external.ok) throw lmsRefusalToException(external.refusal);
  return {
    organizationId,
    sourceKind: source.value,
    metadata: metadata.value,
    policy,
    externalUrl: external.value.url,
  };
}
