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
import type {
  UxJourneysCapabilitiesQueryDto,
  UxJourneysCapabilityProjectionDto,
} from './dto/ux-journeys-capabilities.dto';

/** What the request itself says about the caller. */
export interface ProjectionViewer {
  /**
   * A support session is answered nothing: no guard behind a publishable id
   * admits it (feature 41 FR-009b), and grants are read by the effective
   * subject.
   */
  impersonated?: boolean;
  /**
   * The tenant owner's own session: only then are the owner's operations
   * asked for (feature 41 FR-009d).
   */
  ownSession?: boolean;
  /** This request's own session has proved a second factor. */
  elevated?: boolean;
  /** Role rows of a tenant-less request's authorization snapshot. */
  roleRows?: readonly { role: string; organization_id: string | null }[];
}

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
 * answers the PLATFORM-scope projection instead: the published vocabulary is
 * what the installed verified profiles publish of the closed platform-operator
 * catalogue for the portal surface, a live PLATFORM role grant decides which of
 * those rows are admitted, and no installed profile admits nothing (ADR-007).
 * Nothing tenant- or school-scoped can enter, and the tenant profile reader is
 * never consulted for it.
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
    actingSchoolId: string | null = null,
    viewer: ProjectionViewer = {},
  ): Promise<UxJourneysCapabilityProjectionDto> {
    const { releaseState, published, granted } = await this.admission(
      tenantId,
      userId,
      query.surface,
      actingSchoolId,
      viewer,
    );
    const admitted = projectNavigation({
      releaseState,
      published,
      grantedOperations: granted,
      surface: query.surface,
    });
    const after = query.after;
    // Private learner data: not even the menu entry without a second factor.
    const remaining = admitted.filter(
      (id) =>
        (!after || id > after) &&
        (viewer.elevated || id !== 'tertiary.exam_accommodation.list'),
    );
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
      pagination: 'LIVE_KEYSET',
    };
  }

  /**
   * The platform branch asks the release catalogue for the PLATFORM scope: the
   * published vocabulary is exactly what the installed profiles publish there
   * (empty, and AUTHORITY_UNAVAILABLE, when none is installed), and only an
   * ADMITTED authority reads grants at all. A live platform grant is then kept
   * only for operations that published set names, so no school or tenant row
   * can enter. A tenant principal keeps the signed-profile path unchanged.
   */
  private async admission(
    tenantId: string | null,
    userId: string,
    surface: DeliverySurface,
    actingSchoolId: string | null,
    viewer: ProjectionViewer,
  ): Promise<Admission> {
    if (tenantId === null) {
      const platform = await this.catalogue.currentPlatform();
      const published = new Set(
        platform.published.map((operation) => operation.operationId),
      );
      const granted = new Set<string>();
      if (platform.releaseState === 'ADMITTED' && !viewer.impersonated) {
        const held = await this.grants.grantedPlatformOperations(
          userId,
          surface,
          published,
          ...(viewer.roleRows ? [viewer.roleRows] : []),
        );
        for (const operationId of held) {
          if (published.has(operationId)) granted.add(operationId);
        }
      }
      return {
        releaseState: platform.releaseState,
        published: platform.published,
        granted,
      };
    }
    const catalogue = await this.catalogue.current(tenantId);
    return {
      releaseState: catalogue.releaseState,
      published: catalogue.published,
      granted:
        catalogue.releaseState === 'ADMITTED' && !viewer.impersonated
          ? await this.grants.grantedOperations(
              tenantId,
              userId,
              surface,
              actingSchoolId,
              viewer.ownSession ?? false,
            )
          : new Set<string>(),
    };
  }
}
