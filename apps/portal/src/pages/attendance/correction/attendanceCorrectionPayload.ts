/**
 * Feature 41 FR-008 / US-41.4 wiring for attendance: a committed learner mark
 * is corrected through POST /attendance/commits/:id/corrections
 * (AttendanceCorrectionController, CorrectAttendanceMarkDto). It is never
 * edited or undone in place.
 *
 * Domain payload = the DTO fields other than intent_id and reason (the shared
 * correction client adds those last): learner_id, base_version_no, status.
 * No other field is sent; the backend whitelist refuses unknown keys.
 *
 * A mark is correctable only when the screen holds the wire facts the DTO
 * needs: commit_id, learner_id, version_no (1 = commit mark, n = correction
 * n) and a status in COMMIT_MARK_STATUSES. These are the field names of the
 * backend CorrectionView. A row without them (for example the legacy
 * attendance_records entries, which carry status only) offers no correction.
 */
import type { CorrectionPayload, CorrectionPriorVersion } from '@/components/corrections';

/** Aggregate path of the attendance correction route, relative to /api/v1. */
export const ATTENDANCE_CORRECTION_AGGREGATE = 'attendance/commits';

/**
 * Catalogue operation id of the attendance mark correction: list A
 * BP-ATTENDANCE-CORRECT-001 (backend first-school-role.catalogue.ts, held by
 * the teacher; AttendanceCorrectionController `@SchoolCapability`). Binding the
 * id is not admission: CorrectWithReason still renders nothing unless the
 * caller's live capability projection admits it.
 */
export const ATTENDANCE_MARK_CORRECTION_OPERATION_ID: string | null = 'BP-ATTENDANCE-CORRECT-001';

/** backend COMMIT_MARK_STATUSES (dto/attendance-configured-commit.dto.ts). */
export const ATTENDANCE_CORRECTION_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;
export type AttendanceCorrectionStatus = (typeof ATTENDANCE_CORRECTION_STATUSES)[number];

export const ATTENDANCE_STATUS_LABEL: Readonly<Record<AttendanceCorrectionStatus, string>> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  EXCUSED: 'Excused',
};

export interface CorrectableAttendanceMark {
  commitId: string;
  learnerId: string;
  /** version_no of the mark as the reviewer sees it. */
  versionNo: number;
  status: AttendanceCorrectionStatus;
  /** Display name of the learner, when the screen has one. */
  learnerLabel?: string;
  /** Human time of the shown version, already formatted. */
  shownAt?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isAttendanceCorrectionStatus(value: unknown): value is AttendanceCorrectionStatus {
  return typeof value === 'string' && (ATTENDANCE_CORRECTION_STATUSES as readonly string[]).includes(value);
}

/** A correctable mark from a wire row, or null when any required fact is missing. */
export function correctableMarkFrom(row: unknown, learnerLabel?: string): CorrectableAttendanceMark | null {
  if (!isRecord(row)) return null;
  const { commit_id, learner_id, version_no, status } = row;
  if (typeof commit_id !== 'string' || !UUID.test(commit_id)) return null;
  if (typeof learner_id !== 'string' || !UUID.test(learner_id)) return null;
  if (typeof version_no !== 'number' || !Number.isInteger(version_no) || version_no < 1) return null;
  if (!isAttendanceCorrectionStatus(status)) return null;
  return {
    commitId: commit_id,
    learnerId: learner_id,
    versionNo: version_no,
    status,
    ...(learnerLabel ? { learnerLabel } : {}),
  };
}

/** The DTO's domain fields for one correction of `mark` to `status`. */
export function attendanceCorrectionPayload(
  mark: CorrectableAttendanceMark,
  status: AttendanceCorrectionStatus,
): CorrectionPayload {
  return { learner_id: mark.learnerId, base_version_no: mark.versionNo, status };
}

/** The version being corrected, shown read-only and retained. */
export function attendancePriorVersion(mark: CorrectableAttendanceMark): CorrectionPriorVersion {
  return {
    versionId: `${mark.commitId}:${mark.learnerId}:${mark.versionNo}`,
    version: mark.versionNo,
    ...(mark.shownAt ? { committedAt: mark.shownAt } : {}),
    fields: [
      { label: 'Learner', value: mark.learnerLabel ?? 'Learner on this register' },
      { label: 'Status', value: ATTENDANCE_STATUS_LABEL[mark.status] },
    ],
  };
}

/**
 * The mark as the server now holds it, read from the appended CorrectionView
 * (`version_no`, `status`; possibly inside the `{ success, data }` envelope).
 * Null when the response does not prove the new version: the caller then
 * keeps the old base and the server refuses a stale one (conflict).
 */
export function markAfterCorrection(
  mark: CorrectableAttendanceMark,
  body: unknown,
): CorrectableAttendanceMark | null {
  const view = isRecord(body) && isRecord(body.data) ? body.data : body;
  if (!isRecord(view)) return null;
  const { version_no, status, commit_id, learner_id } = view;
  if (commit_id !== mark.commitId || learner_id !== mark.learnerId) return null;
  if (typeof version_no !== 'number' || !Number.isInteger(version_no) || version_no <= mark.versionNo) return null;
  if (!isAttendanceCorrectionStatus(status)) return null;
  return { ...mark, versionNo: version_no, status };
}
