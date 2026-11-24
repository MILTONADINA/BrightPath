import { Injectable } from '@nestjs/common';
import type {
  DeliverySurface,
  PublishedOperation,
  ReleaseState,
} from '../common/graph-ux-journeys-policy-helper';

/**
 * The artifact-published operation catalogue of the active signed release
 * profile (ADR-007). ADR-007 is Proposed and no profile is signed, so the
 * default source reports the release authority as unavailable and publishes
 * nothing: every projection is empty and fails closed (FR-009).
 */
export const UX_RELEASE_CATALOGUE = Symbol('UX_RELEASE_CATALOGUE');

export interface UxReleaseCatalogue {
  releaseState: ReleaseState;
  published: PublishedOperation[];
}

export interface UxReleaseCataloguePort {
  /** `tenantId` is server-derived; profiles are selected per exact scope. */
  current(tenantId: string): Promise<UxReleaseCatalogue>;
}

/**
 * Live principal capabilities by catalogue operation id (server scope only),
 * already intersected with what the release profile admits for the exact
 * scope and surface each capability is held in.
 */
export const UX_OPERATION_GRANTS = Symbol('UX_OPERATION_GRANTS');

export interface UxOperationGrantPort {
  grantedOperations(
    tenantId: string,
    actorUserId: string,
    surface: DeliverySurface,
  ): Promise<ReadonlySet<string>>;

  /**
   * OWNER-GRANT-001 platform scope: the operations of the caller's live
   * PLATFORM role grant, for a principal that carries no tenant. School and
   * tenant rows never enter (the platform grant is not issued inside a
   * school); no live platform grant answers the empty set.
   */
  grantedPlatformOperations(
    actorUserId: string,
    surface: DeliverySurface,
  ): Promise<ReadonlySet<string>>;
}

@Injectable()
export class UnsignedUxReleaseCatalogue implements UxReleaseCataloguePort {
  current(): Promise<UxReleaseCatalogue> {
    return Promise.resolve({
      releaseState: 'AUTHORITY_UNAVAILABLE',
      published: [],
    });
  }
}

@Injectable()
export class DenyAllUxOperationGrants implements UxOperationGrantPort {
  grantedOperations(): Promise<ReadonlySet<string>> {
    return Promise.resolve(new Set<string>());
  }

  grantedPlatformOperations(): Promise<ReadonlySet<string>> {
    return Promise.resolve(new Set<string>());
  }
}
