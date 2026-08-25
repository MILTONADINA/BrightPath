import 'package:uuid/uuid.dart';

import 'sync_operation.dart';
import 'sync_operation_timestamp.dart';

/// Canonical builders for offline sync-queue operations.
///
/// CRITICAL CONTRACT: the [SyncOperation.data] produced here must match the
/// backend SINGLE-RECORD sync DTOs *exactly* (snake_case keys), because the
/// sync replay POSTs `data` verbatim to `/sync/record/:table` where it is
/// validated with `forbidNonWhitelisted: true`. Any extra or renamed key →
/// HTTP 400 → the op fails permanently and the offline write is lost.
///
/// Backend contracts (single record, NOT the bulk shapes):
///   attendance_records → SyncPushAttendanceDto:
///     { id, class_id, date, status?, notes?, _base_updated_at?, _version? }
///   grades → SyncPushGradeDto:
///     { id, student_id, subject_id, assessment_id, class_section_id, term_id,
///       marks_obtained, max_marks, letter_grade?, points?, remarks?,
///       _base_updated_at?, _version?, _client_intent?, _client_created_at? }
///
/// The keys these builders emit are asserted against the DTO contract by
/// `test/core/offline/sync_payloads_contract_test.dart` so the contract can't
/// silently drift again.
class SyncPayloads {
  const SyncPayloads._();

  static const _uuid = Uuid();

  /// Lifecycle `status` on the attendance_records DTO. This is the PARENT
  /// record status (draft/submitted/approved) — the per-student present/absent
  /// marks travel in the `entries` array and are upserted into
  /// `attendance_entries` server-side. An offline submission is 'submitted'.
  static const attendanceStatusSubmitted = 'submitted';
  static const attendanceReplayEntryLimit = 500;

  /// Deterministic UUIDv5 so re-saving the same (class, date) offline reuses the
  /// same server `id` → one attendance_record per class/day and the backend
  /// upsert is idempotent instead of inserting duplicates on each replay.
  static String stableAttendanceRecordId({
    required String classId,
    required String date,
  }) =>
      _uuid.v5(Namespace.url.value, 'attendance:$classId:$date');

  /// One offline operation for a class/date attendance submission, carrying the
  /// full roster of per-student marks.
  ///
  /// `data` matches SyncPushAttendanceDto exactly, including `entries`
  /// ([{ student_id, status }]) which the server upserts into
  /// `attendance_entries` keyed on (record, student). [studentStatuses] maps a
  /// student id to one of present/absent/late/excused.
  static SyncOperation attendanceOp({
    required String classId,
    required String date,
    required Map<String, String> studentStatuses,
    required String tenantId,
    String userId = '',
    String? recordId,
    String? status = attendanceStatusSubmitted,
    String? baseUpdatedAt,
  }) {
    if (studentStatuses.length > attendanceReplayEntryLimit) {
      throw ArgumentError.value(
        studentStatuses.length,
        'studentStatuses',
        'exceeds replay limit $attendanceReplayEntryLimit',
      );
    }
    final id = recordId ??
        stableAttendanceRecordId(
          classId: classId,
          date: date,
        );
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: id,
      tenantId: tenantId,
      userId: userId,
      data: <String, dynamic>{
        'id': id,
        'class_id': classId,
        'date': date,
        if (status != null) 'status': status,
        'entries': [
          for (final e in studentStatuses.entries)
            {'student_id': e.key, 'status': e.value},
        ],
        // Finding #22: include base version when the caller loaded an existing
        // record's server updated_at so the server can detect a stale-write
        // conflict (409). On first offline create there is no base version.
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }

  /// One offline operation per filled grade. `data` matches SyncPushGradeDto
  /// exactly. All five FK ids are required by the DTO; callers must supply them
  /// (the assessment row carries subject_id/class_section_id/term_id).
  static SyncOperation gradeOp({
    required String studentId,
    required String subjectId,
    required String assessmentId,
    required String classSectionId,
    required String termId,
    required num marksObtained,
    required num maxMarks,
    required String tenantId,
    String userId = '',
    String? letterGrade,
    String? remarks,
    String? baseUpdatedAt,
  }) {
    final id = _uuid.v5(
      Namespace.url.value,
      'grade:$assessmentId:$studentId:$termId',
    );
    // Capture once and persist both representations. Retries replay `data`
    // verbatim, so this must never be recomputed when the operation is sent.
    final createdAt = SyncOperationTimestamp.now();
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'grades',
      entityId: id,
      tenantId: tenantId,
      userId: userId,
      timestamp: createdAt.millisecondsSinceEpoch,
      data: <String, dynamic>{
        'id': id,
        'student_id': studentId,
        'subject_id': subjectId,
        'assessment_id': assessmentId,
        'class_section_id': classSectionId,
        'term_id': termId,
        // marks_obtained → grades.marks_obtained is Decimal(6,2): a fractional
        // value (e.g. 7.5) is valid and must round-trip verbatim.
        'marks_obtained': marksObtained,
        // R14-08: grades.max_marks AND assessments.max_marks are Prisma `Int`
        // columns, and SyncPushGradeDto validates max_marks with @IsInt under
        // forbidNonWhitelisted. A fractional max (e.g. 7.5) would 400 on every
        // replay; a 400 is NOT a connectivity error, so the op burns its retry
        // budget and the marks are silently lost. Coerce to an integer on the
        // wire so the offline op can never form a poison payload.
        'max_marks': maxMarks.round(),
        if (letterGrade != null) 'letter_grade': letterGrade,
        if (remarks != null) 'remarks': remarks,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
        if (baseUpdatedAt == null) '_client_intent': 'create',
        '_client_created_at': createdAt.iso8601Utc,
      },
    );
  }
}

// Clinic-visit + security-round op builders live in
// sync_payloads_field_ops.dart (SyncFieldPayloads) — same contract, split to
// respect the 200-line limit.
