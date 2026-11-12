import type { OfflineRecoveryOperation } from '../common/graph-offline-recovery-policy-helper';

/**
 * Offline preload bundle shapes, extracted from offline-preload.service.ts so
 * the service stays under its line cap (feature 28).
 */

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

export interface OfflinePreloadBundle {
  students: PreloadStudent[];
  classes: PreloadClass[];
  subjects: PreloadSubject[];
  attendance: PreloadAttendance[];
  messages: PreloadMessage[];
  offline_profile: OfflinePreloadProfileStamp;
}

/**
 * Feature 28 FR-001 / FR-003: the profile the bundle was issued under and the
 * offline-recovery operations it admits for the caller's schools. A client
 * must refuse to act offline on any operation not listed here, and must
 * discard the bundle when the stamp no longer matches the server's.
 */
export interface OfflinePreloadProfileStamp {
  profile_id: string;
  profile_generation: number;
  operations: OfflineRecoveryOperation[];
}
