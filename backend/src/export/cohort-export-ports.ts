import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { CohortExportPurpose } from './api-cohort-export.helper';
import type {
  CohortSnapshotMember,
  SourceRowVersion,
} from './cohort-export-snapshot.helper';

/**
 * BPB-API-COHORT-EXPORT adapter ports. Providers are reached only through these
 * interfaces; no live provider, key or bucket is configured. The default bindings
 * refuse, so every purpose stays disabled until a profile supplies a policy and a store.
 */

export const COHORT_EXPORT_POLICY = Symbol('COHORT_EXPORT_POLICY');
export const COHORT_EXPORT_ARTIFACT_STORE = Symbol(
  'COHORT_EXPORT_ARTIFACT_STORE',
);
export const COHORT_EXPORT_SOURCES = Symbol('COHORT_EXPORT_SOURCES');

/**
 * Per-purpose limits and retention. Row/byte limits are profile configuration (LB-33)
 * and retention is LB-08 (OPEN); `null` means undecided, and an undecided purpose is
 * refused as disabled.
 */
export interface CohortExportPurposePolicy {
  row_limit: number;
  byte_limit: number;
  retention_seconds: number;
  generation_timeout_ms: number;
  official_document: boolean;
}

export interface CohortExportPolicy {
  forPurpose(purpose: CohortExportPurpose): CohortExportPurposePolicy | null;
}

/** Default: no purpose has decided limits or retention, so none is enabled. */
export const UNDECIDED_COHORT_EXPORT_POLICY: CohortExportPolicy = {
  forPurpose: () => null,
};

/** Private, content-addressed artifact store. No client write grant. */
export interface CohortExportArtifactStore {
  put(
    tenantId: string,
    digest: string,
    bytes: Buffer,
  ): Promise<{ object_ref: string }>;
  /** Read one chunk; the proxy re-authorizes before each call. */
  readChunk(
    tenantId: string,
    objectRef: string,
    offset: number,
    length: number,
  ): Promise<Buffer>;
  remove(tenantId: string, objectRef: string): Promise<void>;
}

export class UnavailableCohortExportArtifactStore implements CohortExportArtifactStore {
  put(): Promise<{ object_ref: string }> {
    return Promise.reject(new Error('export artifact store is not configured'));
  }
  readChunk(): Promise<Buffer> {
    return Promise.reject(new Error('export artifact store is not configured'));
  }
  remove(): Promise<void> {
    return Promise.resolve();
  }
}

/** One purpose's cohort: resolved under the requester's scope, then read by frozen ids. */
export interface CohortExportSource {
  purpose: CohortExportPurpose;
  columns: readonly string[];
  format: 'csv';
  template_id: string;
  template_version: string;
  resolveMembers(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters: Record<string, string>,
  ): Promise<CohortSnapshotMember[]>;
  readRows(
    tenantId: string,
    organizationIds: readonly string[],
    sourceIds: readonly string[],
  ): Promise<{ versions: SourceRowVersion[]; rows: Record<string, unknown>[] }>;
}

export type CohortExportSources = ReadonlyArray<CohortExportSource>;

/** Capability grant table (OWNER-GRANT-001 undecided: empty by default). */
export const COHORT_EXPORT_GRANT_TABLE = Symbol('COHORT_EXPORT_GRANT_TABLE');
export type CohortExportGrantTable = Readonly<
  Record<string, readonly string[]>
>;

/** The authenticated caller as the export services see it. */
export interface CohortExportActor {
  tenantId: string;
  actorId: string;
  roles: readonly string[];
  scope: ActorOrganizationScope;
}

/** A source refuses a cohort above its member ceiling rather than silently truncating it. */
export class CohortTooLargeError extends Error {
  constructor() {
    super('cohort exceeds the member read ceiling');
  }
}
