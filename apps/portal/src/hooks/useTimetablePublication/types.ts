/**
 * Feature 89 (tertiary timetable) publication-operations types.
 *
 * These mirror the NestJS wire shapes of the versioned-timetable routes
 * (backend/src/timetable/timetable-version-*.controller.ts). They are hand-kept
 * only until the regenerated OpenAPI client exposes them; the backend is the
 * source of truth for every field and every decision.
 */

export type TimetableVersionState =
  | "draft"
  | "validated"
  | "published"
  | "superseded"
  | "withdrawn";

/** One row of GET /timetables/versions?period_id=&cursor=&limit= (keyset, <= 100). */
export interface TimetableVersionItem {
  id: string;
  /** Null while the version is a draft or validated (it has no published number yet). */
  version_no: number | null;
  name: string | null;
  state: TimetableVersionState;
  published_at: string | null;
  withdrawn_at: string | null;
  /** The version this one superseded, when it is a supersession. */
  supersedes: string | null;
  /** Pointer version this version was DRAFTED against; not the withdraw base. */
  base_version: number | null;
  /**
   * Current publication pointer version the withdraw call must echo as
   * `base_version`. The list route does not return it today (open question in
   * wiring.md); the tab reads it from GET /timetables/current instead.
   */
  pointer_version: number | null;
  /** School timezone snapshot of the version, when the list route returns it. */
  school_timezone: string | null;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Server-decided exception status. `stale` means the offering or accommodation
 * policy changed after the exception was drafted (TIMETABLE.POLICY_STALE).
 */
export type ClashExceptionStatus = "active" | "stale" | "expired" | "unknown";

/** One row of GET /timetables/versions/:id/exceptions?cursor=&limit=. */
export interface ClashExceptionItem {
  id: string;
  reviewer_id: string | null;
  reason: string;
  offering_version_ids: string[];
  expires_at: string | null;
  status: ClashExceptionStatus;
  slot_no_a: number | null;
  slot_no_b: number | null;
  cohort_id: string | null;
  accommodation_version: number | null;
}

/** Per-recipient delivery state; independent of publication (FR-006). */
export type DeliveryState = "queued" | "sent" | "failed" | "acknowledged";

/** One row of GET /timetables/versions/:id/deliveries. */
export interface DeliveryItem {
  id: string;
  recipient_id: string;
  state: DeliveryState | string;
  attempt_count: number;
  last_failure_code: string | null;
  updated_at: string;
}

/** What GET /timetables/current says about the one current publication of a period. */
export interface CurrentPublication {
  versionId: string;
  versionNo: number | null;
  schoolTimezone: string | null;
  pointerVersion: number | null;
}

export interface UtilizationTotal {
  resource_kind: string;
  resources: number;
  reserved_minutes: number;
}

/** GET /timetables/utilization (FR-007). `completeness.complete` is the server's flag. */
export interface UtilizationReport {
  scope: { organization_id: string; period_id: string };
  interval: { from: string; to: string; timezone: string };
  source_versions: {
    published_version_id: string | null;
    published_version_no: number | null;
    published_policy_version_id: string | null;
    current_policy_version_id: string | null;
    pointer_version: number | null;
  };
  completeness: { complete: boolean; reasons: string[] };
  totals: UtilizationTotal[];
}

export interface UtilizationQuery {
  periodId: string;
  /** School-local calendar date, YYYY-MM-DD. */
  from: string;
  /** School-local calendar date, YYYY-MM-DD. */
  to: string;
}

/** Body of POST /timetables/versions/:id/withdraw (TimetableVersionWithdrawDto). */
export interface WithdrawRequestBody {
  intent_id: string;
  base_version: number;
  effective_at: string;
  notice_message?: string;
  reason: string;
}

/** Response of the withdraw route (TimetableWithdrawalView). */
export interface WithdrawalResult {
  fact_id: string;
  version_id: string;
  kind: "withdraw";
  effective_at: string;
  notice_message: string | null;
  reason: string;
  applied: boolean;
  draft_retained: boolean;
}

/** Body of POST /timetables/versions/:id/exceptions (TimetableVersionExceptionDto). */
export interface ClashExceptionRequestBody {
  intent_id: string;
  slot_no_a: number;
  slot_no_b: number;
  cohort_id: string;
  reason: string;
  offering_version_ids: string[];
  accommodation_version: number;
  expires_at: string;
}

/** Response of the exception route (TimetableExceptionView). */
export interface ClashExceptionResult {
  id: string;
  version_id: string;
  slot_no_a: number;
  slot_no_b: number;
  cohort_id: string;
  reviewer_id: string;
  policy_version_id: string;
  accommodation_version: number;
  expires_at: string;
}

/** A collision the draft validation report listed, offered to the reviewer as a starting point. */
export interface DraftCollisionHint {
  slot_no: number;
  other_slot_no: number;
  resource_id: string;
}
