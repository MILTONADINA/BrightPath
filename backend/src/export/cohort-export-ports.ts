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
  /** FR-004: the data classes this purpose's artifact carries. */
  data_classes: readonly string[];
  /** FR-004: non-secret name of the custody arrangement, never key material. */
  key_custody_ref: string;
}

/** FR-004: a policy or job that names no data class or no key custody binds nothing. */
export function isCustodyBound(bound: {
  data_classes?: readonly string[] | null;
  key_custody_ref?: string | null;
}): boolean {
  return (
    !!bound.data_classes?.length &&
    bound.data_classes.every((c) => c.trim() !== '') &&
    !!bound.key_custody_ref?.trim()
  );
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

/**
 * FR-009/FR-010 domain purposes whose content belongs to the payroll and attendance
 * features. They are NOT in COHORT_EXPORT_PURPOSES (the request DTO cannot select them)
 * and no policy admits them, so they are doubly disabled; catalogue ids are working
 * labels until LB-09/LB-11 assign them (see .git/p5-stage/gen-pipeline/wiring.md).
 */
export const COHORT_EXPORT_DOMAIN_PURPOSES = {
  PAYROLL_BANK_FILE: 'export.payroll_bank_file.request',
  PAYSLIP: 'export.payslip.request',
  ATTENDANCE_REGISTER: 'export.attendance_register.request',
} as const;
export type CohortExportDomainPurpose =
  keyof typeof COHORT_EXPORT_DOMAIN_PURPOSES;
export type CohortExportSourcePurpose =
  CohortExportPurpose | CohortExportDomainPurpose;

/** One purpose's cohort: resolved under the requester's scope, then read by frozen ids. */
export interface CohortExportSource {
  purpose: CohortExportSourcePurpose;
  columns: readonly string[];
  format: 'csv';
  template_id: string;
  template_version: string;
  resolveMembers(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters: Record<string, string>,
  ): Promise<CohortSnapshotMember[]>;
  /** `filters` are the job's frozen, allow-listed filters (e.g. the one session id). */
  readRows(
    tenantId: string,
    organizationIds: readonly string[],
    sourceIds: readonly string[],
    filters: Record<string, string>,
  ): Promise<{ versions: SourceRowVersion[]; rows: Record<string, unknown>[] }>;
  /**
   * FR-009: official sources say whether every frozen member's result is published.
   * A source without this method is treated as unpublished, so it can never issue final.
   */
  resultsPublished?(
    tenantId: string,
    organizationIds: readonly string[],
    sourceIds: readonly string[],
    filters: Record<string, string>,
  ): Promise<boolean>;
}

export type CohortExportSources = ReadonlyArray<CohortExportSource>;

/** The export grant source (feature 30 FR-072, OWNER-GRANT-001 PROVISIONAL). */
export const COHORT_EXPORT_GRANT_TABLE = Symbol('COHORT_EXPORT_GRANT_TABLE');
export type CohortExportGrantTable = Readonly<
  Record<string, readonly string[]>
>;

/** One person, one capability; `secondFactorVerified` is this session's proof. */
export interface CohortExportGrantQuestion {
  tenantId: string;
  userId: string;
  capability: string;
  secondFactorVerified: boolean;
}

/** Stored named school grants. A missing second factor throws step-up. */
export interface CohortExportStoredGrants {
  holds(
    question: CohortExportGrantQuestion & { organizationId: string },
  ): Promise<boolean>;
  schoolsHolding(question: CohortExportGrantQuestion): Promise<string[]>;
}

/**
 * The module binds only the stored source. A role table is still understood so
 * that the policy specs written against it stay as they are.
 */
export type CohortExportGrantSource =
  CohortExportGrantTable | CohortExportStoredGrants;

export function isStoredExportGrants(
  source: CohortExportGrantSource,
): source is CohortExportStoredGrants {
  return typeof (source as CohortExportStoredGrants).holds === 'function';
}

/** The authenticated caller as the export services see it. */
export interface CohortExportActor {
  tenantId: string;
  actorId: string;
  roles: readonly string[];
  scope: ActorOrganizationScope;
  /** Set only when this session proved a second factor. */
  secondFactorVerified?: boolean;
}

/** A source refuses a cohort above its member ceiling rather than silently truncating it. */
export class CohortTooLargeError extends Error {
  constructor() {
    super('cohort exceeds the member read ceiling');
  }
}

/**
 * FR-009 issuer port: the issuer key and signature that bind the exact issued bytes.
 * No live key exists; the default binding has no key and refuses to sign, so every
 * official purpose stays VERIFIED (never issued) and raises its age signal.
 */
export const COHORT_EXPORT_ISSUER = Symbol('COHORT_EXPORT_ISSUER');

export interface CohortExportIssuer {
  /** The current issuer key for one leaf, or null when none is configured. */
  currentKey(
    tenantId: string,
    organizationId: string,
  ): Promise<{ key_id: string } | null>;
  /** Sign one payload digest with `keyId`; returns an opaque signature reference. */
  sign(
    tenantId: string,
    keyId: string,
    payloadDigest: string,
  ): Promise<{ signature_ref: string }>;
}

export class UnavailableCohortExportIssuer implements CohortExportIssuer {
  currentKey(): Promise<{ key_id: string } | null> {
    return Promise.resolve(null);
  }
  sign(): Promise<{ signature_ref: string }> {
    return Promise.reject(new Error('export issuer is not configured'));
  }
}
