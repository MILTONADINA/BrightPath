import 'package:uuid/uuid.dart';

import 'sync_operation.dart';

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
///       _base_updated_at?, _version? }
///
/// The keys these builders emit are asserted against the DTO contract by
/// `test/core/offline/sync_payloads_contract_test.dart` so the contract can't
/// silently drift again.
class SyncPayloads {
  const SyncPayloads._();

  static const _uuid = Uuid();

  /// Allowed `status` values on the attendance_records DTO. NOTE: this is the
  /// PARENT attendance-record lifecycle status — NOT a per-student
  /// present/absent value (those live on `attendance_entries`, which is not a
  /// sync-writable table). An offline-submitted record is marked 'submitted'.
  static const attendanceStatusSubmitted = 'submitted';

  /// Deterministic UUIDv5 so re-saving the same (class, date, student) offline
  /// reuses the same server `id` → the backend upsert is idempotent instead of
  /// inserting duplicate rows on each replay attempt.
  static String stableAttendanceId({
    required String classId,
    required String date,
    required String studentId,
  }) =>
      _uuid.v5(Namespace.url.value, 'attendance:$classId:$date:$studentId');

  /// One offline operation per student for a class/date attendance submission.
  ///
  /// `data` matches SyncPushAttendanceDto exactly. `status` is omitted unless a
  /// valid lifecycle status is supplied (sending 'present'/'absent' would fail
  /// the server's `@IsIn(['draft','submitted','approved'])` whitelist).
  static List<SyncOperation> attendanceOps({
    required String classId,
    required String date,
    required List<String> studentIds,
    required String tenantId,
    String? status = attendanceStatusSubmitted,
    String? baseUpdatedAt,
  }) {
    return [
      for (final studentId in studentIds)
        SyncOperation(
          id: _uuid.v4(),
          type: SyncOperationType.create,
          table: 'attendance_records',
          entityId: stableAttendanceId(
            classId: classId,
            date: date,
            studentId: studentId,
          ),
          tenantId: tenantId,
          data: <String, dynamic>{
            'id': stableAttendanceId(
              classId: classId,
              date: date,
              studentId: studentId,
            ),
            'class_id': classId,
            'date': date,
            if (status != null) 'status': status,
            // Finding #22: include base version when the caller loaded an
            // existing record's server updated_at so the server can detect a
            // stale-write conflict (409). On first offline create there is no
            // base version, so it is correctly absent.
            if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
          },
        ),
    ];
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
    String? letterGrade,
    String? remarks,
    String? baseUpdatedAt,
  }) {
    final id = _uuid.v5(
      Namespace.url.value,
      'grade:$assessmentId:$studentId:$termId',
    );
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'grades',
      entityId: id,
      tenantId: tenantId,
      data: <String, dynamic>{
        'id': id,
        'student_id': studentId,
        'subject_id': subjectId,
        'assessment_id': assessmentId,
        'class_section_id': classSectionId,
        'term_id': termId,
        'marks_obtained': marksObtained,
        'max_marks': maxMarks,
        if (letterGrade != null) 'letter_grade': letterGrade,
        if (remarks != null) 'remarks': remarks,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }
}
