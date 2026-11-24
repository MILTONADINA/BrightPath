import { Inject, Injectable } from '@nestjs/common';
import {
  projectNavigation,
  type DeliverySurface,
  type PublishedOperation,
  type ReleaseState,
} from '../common/graph-ux-journeys-policy-helper';
import {
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
  type UxOperationGrantPort,
  type UxReleaseCataloguePort,
} from './release-catalogue.port';
import { PLATFORM_SCOPE_PUBLISHED_OPERATIONS } from './platform-operator-operations.helper';
import type {
  UxJourneysCapabilitiesQueryDto,
  UxJourneysCapabilityProjectionDto,
} from './dto/ux-journeys-capabilities.dto';

/** What the projection is computed from, before surface and paging. */
interface Admission {
  releaseState: ReleaseState;
  published: readonly PublishedOperation[];
  granted: ReadonlySet<string>;
}

/**
 * GET /me/capabilities (feature 41 FR-009): the caller's admitted operations
 * for one surface = artifact-published operations of the signed release
 * profile intersected with the principal's live capabilities in the
 * server-derived tenant. Route classification, generated types, component
 * existence and role labels are not inputs. With no signed profile (ADR-007
 * Proposed) the projection is empty and says why.
 *
 * A principal with NO tenant (the platform operator, feature-30 line 153:
 * "holds no school-content capability and is never issued inside a school")
 * answers the PLATFORM-scope projection instead: the closed platform-operator
 * catalogue is the published vocabulary and a live PLATFORM role grant decides
 * which of its rows are admitted. Nothing tenant- or school-scoped can enter,
 * and the tenant profile reader is never consulted for it.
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
    tenantId: string | null,
    userId: string,
    query: UxJourneysCapabilitiesQueryDto,
  ): Promise<UxJourneysCapabilityProjectionDto> {
    const { releaseState, published, granted } = await this.admission(
      tenantId,
      userId,
      query.surface,
    );
    const admitted = projectNavigation({
      releaseState,
      published,
      grantedOperations: granted,
      surface: query.surface,
    });
    const after = query.after;
    const remaining = after ? admitted.filter((id) => id > after) : admitted;
    const limit = query.limit ?? 25;
    const page = remaining.slice(0, limit);
    const hasMore = remaining.length > limit;
    return {
      release_state: releaseState,
      reason_code:
        releaseState === 'ADMITTED'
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

  /**
   * The platform branch answers ADMITTED because no tenant release profile
   * exists to be unavailable: its published vocabulary is the closed
   * catalogue, and a principal with no live platform grant reads an empty,
   * complete projection of its own authority rather than a refusal. A tenant
   * principal keeps the signed-profile path unchanged.
   */
  private async admission(
    tenantId: string | null,
    userId: string,
    surface: DeliverySurface,
  ): Promise<Admission> {
    if (tenantId === null) {
      return {
        releaseState: 'ADMITTED',
        published: PLATFORM_SCOPE_PUBLISHED_OPERATIONS,
        granted: await this.grants.grantedPlatformOperations(userId, surface),
      };
    }
    const catalogue = await this.catalogue.current(tenantId);
    return {
      releaseState: catalogue.releaseState,
      published: catalogue.published,
      granted:
        catalogue.releaseState === 'ADMITTED'
          ? await this.grants.grantedOperations(tenantId, userId, surface)
          : new Set<string>(),
    };
  }
}
