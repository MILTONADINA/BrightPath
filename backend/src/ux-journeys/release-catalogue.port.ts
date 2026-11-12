import { Injectable } from '@nestjs/common';
import type {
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
  current(): Promise<UxReleaseCatalogue>;
}

/** Live principal capabilities by catalogue operation id (server scope only). */
export const UX_OPERATION_GRANTS = Symbol('UX_OPERATION_GRANTS');

export interface UxOperationGrantPort {
  grantedOperations(
    tenantId: string,
    actorUserId: string,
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
}
