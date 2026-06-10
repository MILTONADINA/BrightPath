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

  /// Lifecycle `status` on the attendance_records DTO. This is the PARENT
  /// record status (draft/submitted/approved) — the per-student present/absent
  /// marks travel in the `entries` array and are upserted into
  /// `attendance_entries` server-side. An offline submission is 'submitted'.
  static const attendanceStatusSubmitted = 'submitted';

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
    String? status = attendanceStatusSubmitted,
    String? baseUpdatedAt,
  }) {
    final id = stableAttendanceRecordId(classId: classId, date: date);
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: id,
      tenantId: tenantId,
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

  /// One offline operation for a clinic visit. `data` matches
  /// SyncPushClinicVisitDto exactly (tenant_id + attended_by are server-derived,
  /// never sent). [visitId] is a client-generated UUID reused across replays so
  /// the server upsert is idempotent.
  static SyncOperation clinicVisitOp({
    required String visitId,
    required String studentId,
    required String complaint,
    required String tenantId,
    String? diagnosis,
    String? treatment,
    String? prescription,
    num? temperature,
    String? bloodPressure,
    num? weight,
    String? referredTo,
    bool? returnToClass,
    String? notes,
    String? status,
    String? baseUpdatedAt,
  }) {
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'clinic_visits',
      entityId: visitId,
      tenantId: tenantId,
      data: <String, dynamic>{
        'id': visitId,
        'student_id': studentId,
        'complaint': complaint,
        if (diagnosis != null) 'diagnosis': diagnosis,
        if (treatment != null) 'treatment': treatment,
        if (prescription != null) 'prescription': prescription,
        if (temperature != null) 'temperature': temperature,
        if (bloodPressure != null) 'blood_pressure': bloodPressure,
        if (weight != null) 'weight': weight,
        if (referredTo != null) 'referred_to': referredTo,
        if (returnToClass != null) 'return_to_class': returnToClass,
        if (notes != null) 'notes': notes,
        if (status != null) 'status': status,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }

  /// One offline operation for a security patrol round. `data` matches
  /// SyncPushSecurityRoundDto exactly (tenant_id + officer_id server-derived).
  /// [roundId] is a client-generated UUID reused across replays for idempotency.
  static SyncOperation securityRoundOp({
    required String roundId,
    required String checkpoint,
    required String tenantId,
    String? status,
    String? notes,
    String? baseUpdatedAt,
  }) {
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'security_rounds',
      entityId: roundId,
      tenantId: tenantId,
      data: <String, dynamic>{
        'id': roundId,
        'checkpoint': checkpoint,
        if (status != null) 'status': status,
        if (notes != null) 'notes': notes,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }
}
