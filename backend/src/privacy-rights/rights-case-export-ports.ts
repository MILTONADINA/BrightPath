/**
 * Feature 83 FR-015 (BP-RIGHTS-ACCESS-001): the three seams an access or
 * portability export depends on. None of them is decided for release 1, so
 * every default implementation is DISABLED (deny by default):
 *
 * - the source inventory (which domain collectors enumerate a subject's
 *   records and their field owners) is not specified by feature 83;
 * - artifact byte storage is "no successor in release 1"
 *   (OWNER-EXPORT-FILE-SUCCESSORS: no downloads or exports in the build);
 * - the capability lifetime is "set by the export lane" (BPB-API-COHORT-EXPORT),
 *   which states no value; no number is invented here.
 *
 * A later profile binds real implementations to these tokens in
 * PrivacyRightsModule. No live provider key is read anywhere in this file.
 */
import { Injectable } from '@nestjs/common';
import { SourceRecord } from './rights-fulfilment.helper';

export const RIGHTS_SOURCE_INVENTORY = Symbol('RIGHTS_SOURCE_INVENTORY');
export const RIGHTS_EXPORT_ARTIFACT_STORE = Symbol(
  'RIGHTS_EXPORT_ARTIFACT_STORE',
);
export const RIGHTS_EXPORT_CAPABILITY_POLICY = Symbol(
  'RIGHTS_EXPORT_CAPABILITY_POLICY',
);

export interface RightsSourceScope {
  readonly tenantId: string;
  readonly organizationId: string | null;
  readonly caseId: string;
  readonly subjectRef: string;
}

/** Enumerates the subject's records, tenant and school predicated. */
export interface RightsSourceInventoryPort {
  /** null means the inventory is not available in this profile. */
  collect(scope: RightsSourceScope): Promise<SourceRecord[] | null>;
}

export interface RightsExportArtifactStorePort {
  /** Stores the canonical bytes; null means byte storage is disabled. */
  put(
    scope: RightsSourceScope,
    digest: string,
    bytes: Buffer,
  ): Promise<string | null>;
  /** Opens a stored artifact; null means it is unavailable or disabled. */
  open(
    tenantId: string,
    artifactRef: string,
  ): Promise<{ readonly bytes: Buffer; readonly contentType: string } | null>;
}

export interface RightsExportCapabilityPolicyPort {
  /** Capability lifetime in ms from the export lane; null = not decided. */
  lifetimeMs(): number | null;
}

@Injectable()
export class DisabledRightsSourceInventory implements RightsSourceInventoryPort {
  collect(): Promise<SourceRecord[] | null> {
    return Promise.resolve(null);
  }
}

@Injectable()
export class DisabledRightsExportArtifactStore implements RightsExportArtifactStorePort {
  put(): Promise<string | null> {
    return Promise.resolve(null);
  }

  open(): Promise<null> {
    return Promise.resolve(null);
  }
}

@Injectable()
export class UndecidedRightsExportCapabilityPolicy implements RightsExportCapabilityPolicyPort {
  lifetimeMs(): number | null {
    return null;
  }
}
