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

export type PreloadDatasetReason =
  'NO_AUTHORIZED_SCOPE' | 'CAPACITY_CAP_REACHED' | 'EXPIRY_POLICY_UNSET';

export interface PreloadDatasetDescriptor {
  dataset_id: string;
  schema_version: number;
  observed_at: Date;
  completeness: 'COMPLETE' | 'PARTIAL' | 'NONE';
  page_count: number;
  truncated_collections: string[];
  expires_at: Date | null;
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

export interface OfflinePreloadBundle {
  dataset: PreloadDatasetDescriptor;
  students: PreloadStudent[];
  classes: PreloadClass[];
  subjects: PreloadSubject[];
  attendance: PreloadAttendance[];
  messages: PreloadMessage[];
}
