// Wire types for the offline preload bundle (split from offline-preload.service.ts to honour the 200-line service cap).

export interface PreloadStudent {
  id: string;
  organization_id: string;
  admission_number: string;
  first_name: string;
  last_name: string;
  current_status: string;
  photo_url: string | null;
  updated_at: Date;
}

export interface PreloadClass {
  id: string;
  name: string;
  code: string | null;
  grade_level_id: string;
  academic_year_id: string;
  class_teacher_id: string | null;
  is_active: boolean;
  updated_at: Date;
}

export interface PreloadSubject {
  id: string;
  name: string;
  code: string;
  category: string | null;
  is_active: boolean;
  updated_at: Date;
}

export interface PreloadAttendance {
  id: string;
  student_id: string;
  class_id: string | null;
  date: Date;
  status: string;
  updated_at: Date | null;
}

export interface PreloadMessage {
  id: string;
  sender_id: string;
  subject: string;
  body: string;
  sent_at: Date;
  created_at: Date;
}

export type PreloadDatasetStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'STALE';

/** Reasons that mean the dataset was never complete or authorized. */
export const PRELOAD_UNAVAILABLE_REASONS = [
  'NO_AUTHORIZED_SCOPE',
  'CAPACITY_CAP_REACHED',
  'EXPIRY_POLICY_UNSET',
  'PARTIAL_PAGE',
  'LEASE_UNAVAILABLE',
] as const;

/**
 * Reasons that mean content the device may already hold was valid and must
 * now lock (FR-003): its scope or lease ended or the paging lost continuity.
 */
export const PRELOAD_STALE_REASONS = [
  'SCOPE_REVOKED',
  'SCOPE_NARROWED',
  'CURSOR_GAP',
  'LEASE_EXPIRED',
  'LEASE_REVOKED',
] as const;

export type PreloadDatasetReason =
  | (typeof PRELOAD_UNAVAILABLE_REASONS)[number]
  | (typeof PRELOAD_STALE_REASONS)[number];

/** Profile limits a dataset must fit (FR-001); null = undecided, no figure invented. */
export interface PreloadDatasetCapacity {
  /** Row bound per collection. */
  max_rows: Record<string, number>;
  /** Byte bound for the whole dataset; null while the profile has not set one. */
  max_bytes: number | null;
}

export type PreloadLeaseState =
  | 'ACTIVE'
  | 'EXPIRED'
  | 'REVOKED'
  | 'UNAVAILABLE';

/** What the device learns about the server-issued authorization lease (FR-003). */
export interface PreloadLeaseSummary {
  lease_id: string | null;
  state: PreloadLeaseState;
  issued_at: Date | null;
  /** Server-issued monotonic expiry; the device clock never extends it. */
  expires_at: Date | null;
  /** HMAC-signed lease token; null when no lease or no signing key. */
  token: string | null;
}

export interface PreloadDatasetDescriptor {
  dataset_id: string;
  schema_version: number;
  /** Server-derived version of the source rows the page was read from. */
  source_version?: string | null;
  observed_at: Date;
  completeness: 'COMPLETE' | 'PARTIAL' | 'NONE';
  page_count: number;
  truncated_collections: string[];
  expires_at: Date | null;
  capacity?: PreloadDatasetCapacity;
  /** Taken from the admitted journey descriptor, never from the request. */
  revocation_policy?: string | null;
  lease?: PreloadLeaseSummary;
  status: PreloadDatasetStatus;
  reasons: PreloadDatasetReason[];
}

/**
 * What a client may rely on before it downloads the dataset: identity, schema
 * version and the owner-decided expiry policy (FR-001). No tenant data.
 */
export interface PreloadDatasetPolicy {
  dataset_id: string;
  schema_version: number;
  /** Owner-decided maximum age in hours; null while the owner has not set one. */
  max_age_hours: number | null;
  status: 'AVAILABLE' | 'UNAVAILABLE';
  reasons: PreloadDatasetReason[];
}

/**
 * Feature 28 FR-001 / FR-003: the release profile the bundle was issued under.
 * A client must discard the bundle when the stamp no longer matches the
 * server's. (Wire field names: open question, recorded in the rebuild notes.)
 */
export interface OfflinePreloadProfileStamp {
  profile_id: string;
  profile_generation: number;
}

export interface OfflinePreloadBundle extends OfflinePreloadProfileStamp {
  dataset: PreloadDatasetDescriptor;
  students: PreloadStudent[];
  classes: PreloadClass[];
  subjects: PreloadSubject[];
  attendance: PreloadAttendance[];
  messages: PreloadMessage[];
}
