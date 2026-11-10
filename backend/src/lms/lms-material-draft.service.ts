import { Injectable } from '@nestjs/common';
import {
  validateMaterialMetadata,
  type PublicationState,
} from '../common/graph-lms-content-policy-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  authorizeLmsMaterialTarget,
  lmsMaterialIdentityWhere,
} from './lms-material-authorization.helper';
import { loadLmsContentPolicy } from './lms-content-config.helper';
import { lmsRefusalToException } from './lms-content-refusal.helper';
import { currentStaffAuthorityVersion } from './lms-staff-authority.helper';
import type { LmsTransitionActor } from './lms-material-publication.service';
import type {
  LmsMaterialDraftEditDto,
  LmsMaterialPublicationOutcomeDto,
  LmsMaterialVersionsPageDto,
  LmsMaterialVersionsQueryDto,
} from './dto/lms-material-transition.dto';

const DEFAULT_VERSION_PAGE = 25;

/**
 * Draft editing and the immutable publication history (FR-009). Only a draft can
 * change; a reviewed, published or withdrawn version is immutable and answers 409.
 * Anchors and sources are never editable (they are part of the audience and the
 * policy-checked source), so no edit can broaden who sees a material.
 */
@Injectable()
export class LmsMaterialDraftService {
  constructor(private readonly prisma: PrismaService) {}

  async editDraft(
    actor: LmsTransitionActor,
    materialId: string,
    dto: LmsMaterialDraftEditDto,
  ): Promise<LmsMaterialPublicationOutcomeDto> {
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId,
      tenantId: actor.tenantId,
      userId: actor.userId,
      authorizedRoleRows: actor.roleRows,
      requireOwner: true,
    });
    if ((material.publication_state as PublicationState) !== 'draft') {
      throw new DomainException(
        ErrorCode.LMS_MATERIAL_PUBLISHED_IMMUTABLE,
        'Only a draft can be edited.',
      );
    }
    if (dto.base_version !== material.publication_version_no) {
      throw lmsRefusalToException('PUBLICATION_BASE_VERSION_STALE');
    }
    const policy = await loadLmsContentPolicy(
      this.prisma,
      actor.tenantId,
      material.organization_id,
    );
    const metadata = validateMaterialMetadata(
      {
        title: dto.title ?? material.title,
        category: dto.category ?? material.category,
        description: dto.description ?? material.description,
        description_locale:
          dto.description_locale ?? material.description_locale,
      },
      policy,
    );
    if (!metadata.ok) throw lmsRefusalToException(metadata.refusal);
    // The author re-confirming their own draft re-stamps their current authority.
    const authority =
      material.uploaded_by === actor.userId
        ? await currentStaffAuthorityVersion(
            this.prisma,
            actor.tenantId,
            actor.userId,
            material.organization_id,
          )
        : material.uploader_assignment_version;
    if (!authority)
      throw lmsRefusalToException('PUBLICATION_STAFF_AUTHORITY_STALE');
    const changed = await this.prisma.course_materials.updateMany({
      where: {
        ...lmsMaterialIdentityWhere(material),
        publication_state: 'draft',
        publication_version_no: material.publication_version_no,
      },
      data: {
        title: dto.title ?? material.title,
        category: metadata.value.category,
        description: metadata.value.description,
        description_locale: metadata.value.description_locale,
        uploader_assignment_version: authority,
        updated_at: new Date(),
      },
    });
    if (changed.count !== 1) {
      throw lmsRefusalToException('PUBLICATION_BASE_VERSION_STALE');
    }
    return {
      id: material.id,
      state: 'draft',
      version_no: material.publication_version_no,
    };
  }

  /** Immutable history, newest first, keyset by version_no; a foreign material is a 404. */
  async listVersions(
    actor: LmsTransitionActor,
    materialId: string,
    query: LmsMaterialVersionsQueryDto,
  ): Promise<LmsMaterialVersionsPageDto> {
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId,
      tenantId: actor.tenantId,
      userId: actor.userId,
      authorizedRoleRows: actor.roleRows,
      requireOwner: false,
    });
    const limit = Math.min(query.limit ?? DEFAULT_VERSION_PAGE, 100);
    const rows = await this.prisma.lms_material_publication_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: material.organization_id,
        material_id: material.id,
        ...(query.after ? { version_no: { lt: query.after } } : {}),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    return {
      data: page.map((row) => ({
        version_no: row.version_no,
        state: row.state,
        actor_id: row.actor_id,
        actor_authority_version: row.actor_authority_version,
        audience_rule_version: row.audience_rule_version,
        reason: row.reason,
        created_at: row.created_at.toISOString(),
      })),
      limit,
      hasMore,
      nextCursor: hasMore ? page[page.length - 1].version_no : null,
    };
  }
}
