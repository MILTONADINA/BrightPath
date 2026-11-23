import { Inject, Injectable } from '@nestjs/common';
import { projectNavigation } from '../common/graph-ux-journeys-policy-helper';
import {
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
  type UxOperationGrantPort,
  type UxReleaseCataloguePort,
} from './release-catalogue.port';
import type {
  UxJourneysCapabilitiesQueryDto,
  UxJourneysCapabilityProjectionDto,
} from './dto/ux-journeys-capabilities.dto';

/**
 * GET /me/capabilities (feature 41 FR-009): the caller's admitted operations
 * for one surface = artifact-published operations of the signed release
 * profile intersected with the principal's live capabilities in the
 * server-derived tenant. Route classification, generated types, component
 * existence and role labels are not inputs. With no signed profile (ADR-007
 * Proposed) the projection is empty and says why.
 */
@Injectable()
export class UxJourneysCapabilitiesService {
  constructor(
    @Inject(UX_RELEASE_CATALOGUE)
    private readonly catalogue: UxReleaseCataloguePort,
    @Inject(UX_OPERATION_GRANTS)
    private readonly grants: UxOperationGrantPort,
  ) {}

  async project(
    tenantId: string,
    userId: string,
    query: UxJourneysCapabilitiesQueryDto,
  ): Promise<UxJourneysCapabilityProjectionDto> {
    const catalogue = await this.catalogue.current(tenantId);
    const granted =
      catalogue.releaseState === 'ADMITTED'
        ? await this.grants.grantedOperations(tenantId, userId, query.surface)
        : new Set<string>();
    const admitted = projectNavigation({
      releaseState: catalogue.releaseState,
      published: catalogue.published,
      grantedOperations: granted,
      surface: query.surface,
    });
    const after = query.after;
    const remaining = after ? admitted.filter((id) => id > after) : admitted;
    const limit = query.limit ?? 25;
    const page = remaining.slice(0, limit);
    const hasMore = remaining.length > limit;
    return {
      release_state: catalogue.releaseState,
      reason_code:
        catalogue.releaseState === 'ADMITTED'
          ? 'admitted'
          : 'release_authority_unavailable',
      surface: query.surface,
      items: page.map((operation_id) => ({
        operation_id,
        release_state: 'ADMITTED' as const,
        reason_code: 'admitted',
      })),
      meta: {
        limit,
        has_more: hasMore,
        next_cursor: hasMore ? (page.at(-1) ?? null) : null,
        complete: !hasMore,
      },
    };
  }
}
