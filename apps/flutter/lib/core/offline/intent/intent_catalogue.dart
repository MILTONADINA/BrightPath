/// Closed, allowlisted offline operation catalogue (feature 57, FR-008).
///
/// One generated record type per backend catalogue id: this enum mirrors
/// `backend/src/sync/sync-operation-catalogue.ts` (`SYNC_OPERATION_IDS`) and
/// the per-table payload DTOs under `backend/src/sync/dto/sync-push-*.dto.ts`.
/// The mobile OpenAPI projection does not yet carry these operations, so the
/// mirror is kept here and asserted key-by-key by the row tests; when the
/// projection is regenerated with them this file must be replaced by it.
///
/// The record target never comes from a caller-supplied table name: a caller
/// names an operation id, and anything outside this enum is refused before any
/// "saved" UI.
library;

enum IntentAction { upsert, delete }

/// Catalogue-type retry classes (FR-011). Each class owns its own budget in
/// `IntentRetryPolicy`; a class is never shared across unrelated domains.
enum IntentRetryClass { attendanceRoster, academicRecord, fieldRecord, removal }

const _attendanceKeys = {'class_id', 'date', 'status', 'notes', 'entries'};
const _attendanceRequired = {'class_id', 'date'};

const _gradeKeys = {
  'student_id',
  'subject_id',
  'assessment_id',
  'class_section_id',
  'term_id',
  'marks_obtained',
  'max_marks',
  'letter_grade',
  'points',
  'remarks',
  '_client_intent',
  '_client_created_at',
};
const _gradeRequired = {
  'student_id',
  'subject_id',
  'assessment_id',
  'class_section_id',
  'term_id',
  'marks_obtained',
  'max_marks',
};

const _clinicKeys = {
  'student_id',
  'complaint',
  'visit_date',
  'visit_time',
  'diagnosis',
  'treatment',
  'prescription',
  'temperature',
  'blood_pressure',
  'weight',
  'referred_to',
  'return_to_class',
  'notes',
  'status',
};
const _clinicRequired = {'student_id', 'complaint', 'visit_date'};

const _roundKeys = {'checkpoint', 'round_time', 'status', 'notes'};
const _roundRequired = {'checkpoint'};

const _none = <String>{};

enum IntentOperationId {
  attendanceUpsert(
    'attendance_records.upsert',
    IntentAction.upsert,
    IntentRetryClass.attendanceRoster,
    _attendanceKeys,
    _attendanceRequired,
  ),
  gradeUpsert(
    'grades.upsert',
    IntentAction.upsert,
    IntentRetryClass.academicRecord,
    _gradeKeys,
    _gradeRequired,
  ),
  clinicVisitUpsert(
    'clinic_visits.upsert',
    IntentAction.upsert,
    IntentRetryClass.fieldRecord,
    _clinicKeys,
    _clinicRequired,
  ),
  securityRoundUpsert(
    'security_rounds.upsert',
    IntentAction.upsert,
    IntentRetryClass.fieldRecord,
    _roundKeys,
    _roundRequired,
  ),
  attendanceDelete(
    'attendance_records.delete',
    IntentAction.delete,
    IntentRetryClass.removal,
    _none,
    _none,
  ),
  gradeDelete(
    'grades.delete',
    IntentAction.delete,
    IntentRetryClass.removal,
    _none,
    _none,
  ),
  clinicVisitDelete(
    'clinic_visits.delete',
    IntentAction.delete,
    IntentRetryClass.removal,
    _none,
    _none,
  ),
  securityRoundDelete(
    'security_rounds.delete',
    IntentAction.delete,
    IntentRetryClass.removal,
    _none,
    _none,
  ),
  studentDelete(
    'students.delete',
    IntentAction.delete,
    IntentRetryClass.removal,
    _none,
    _none,
  ),
  classDelete(
    'classes.delete',
    IntentAction.delete,
    IntentRetryClass.removal,
    _none,
    _none,
  );

  const IntentOperationId(
    this.wireId,
    this.action,
    this.retryClass,
    this.payloadKeys,
    this.requiredKeys,
  );

  /// The backend `operation_id` value.
  final String wireId;
  final IntentAction action;
  final IntentRetryClass retryClass;

  /// Exactly the payload members the backend per-table DTO accepts, minus the
  /// fields the operation record carries itself (`id` is `record_id`; the base
  /// version is the record's `base_version`, never `_base_updated_at`).
  final Set<String> payloadKeys;
  final Set<String> requiredKeys;

  /// Null for anything outside the closed catalogue.
  static IntentOperationId? fromWireId(String raw) {
    for (final operation in values) {
      if (operation.wireId == raw) return operation;
    }
    return null;
  }
}
