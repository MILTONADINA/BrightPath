/**
 * Feature 89 timetable draft/publish wire types (portal projection).
 *
 * These mirror backend/src/timetable/dto/timetable-version.dto.ts. They are a
 * hand-kept projection only until the generated `@brightpath/shared` client exposes
 * the timetable-version operations; the backend stays the source of truth.
 */

/** Provisional LB-33 ceilings, enforced server-side; mirrored here for UX only. */
export const TIMETABLE_DRAFT_MAX_SLOTS_PER_REQUEST = 500;
export const TIMETABLE_DRAFT_MAX_SLOTS_PER_VERSION = 2000;

export type TimetableDraftState = 'draft' | 'validated';

/** One validation finding as the database validator reports it. */
export interface TimetableValidationIssue {
  type: string;
  slot_no?: number;
  other_slot_no?: number;
  /** cross_school: which reference was refused (room, staff, cohort, resource...). */
  kind?: string;
  resource_kind?: string;
  resource_id?: string;
  reason?: string;
  limit?: number;
}

/** GET/POST/PUT /timetables/drafts... response (TimetableVersionDraftViewDto). */
export interface TimetableDraftView {
  id: string;
  name: string;
  state: TimetableDraftState;
  period_id: string;
  school_timezone: string;
  /** Draft revision; the compare-and-set token for edits and the publish base_version. */
  revision: number;
  /** Publication pointer version the draft was based on (stale-base detection). */
  base_version: number;
  slot_count: number;
  policy_version_id: string;
  /** True only after a deliberate validation with no errors. */
  valid: boolean;
  errors: TimetableValidationIssue[];
}

/** One school-local recurring slot (TimetableVersionSlotDto). */
export interface TimetableDraftSlotInput {
  class_section_id: string;
  subject_id: string;
  offering_version_id?: string;
  /** ISO weekday, Monday = 1. */
  local_day: number;
  /** HH:mm wall clock in the school timezone. */
  local_start: string;
  local_end: string;
  /** YYYY-MM-DD school-local dates. */
  local_date_from: string;
  local_date_to: string;
  room_id?: string;
  staff_ids: string[];
  cohort_ids?: string[];
  resource_ids?: string[];
}

export interface TimetableDraftCreateInput {
  name: string;
  period_id: string;
}

/** POST /timetables/drafts/:id/publish response (TimetableVersionPublishedViewDto). */
export interface TimetablePublishedView {
  id: string;
  version_no: number;
  state: 'published' | 'superseded' | 'withdrawn';
  period_id: string;
  school_timezone: string;
  provenance: Record<string, unknown>;
}

/** An academic period (terms row) a draft can be bound to. */
export interface TimetableDraftPeriod {
  id: string;
  name: string;
  start_date?: string | null;
  end_date?: string | null;
}

export interface TimetableDraftOption {
  id: string;
  label: string;
}

export interface TimetableDraftOptions {
  classes: TimetableDraftOption[];
  subjects: TimetableDraftOption[];
  teachers: TimetableDraftOption[];
  rooms: TimetableDraftOption[];
  /** False when the room list could not be read; room choice is then unavailable. */
  roomsAvailable: boolean;
}
