import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_refusal.dart';
import '../../../core/offline/intent/intent_save_outcome.dart';
import '../../../core/offline/sync_enqueue.dart';
import 'grade_payload_validator.dart';

class VersionedGradeSaveResult {
  final bool success;
  final bool savedOffline;
  final Set<String> acceptedStudentIds;
  final Set<String> committedOnlineStudentIds;
  final String? errorMessage;

  const VersionedGradeSaveResult({
    required this.success,
    required this.acceptedStudentIds,
    this.committedOnlineStudentIds = const {},
    this.savedOffline = false,
    this.errorMessage,
  });
}

const _gradeIntentsUnwired =
    'Saving changes to existing marks is not enabled in this release. '
    'Nothing was saved.';

/// Saves corrections of existing grade rows as typed `grades.upsert`
/// intents (feature 57, FR-007/FR-008/FR-011). Each row is retained
/// atomically with the server version it was loaded at as `base_version`,
/// then sent by `intent_id` under its bound idempotency key. A concurrent
/// correction becomes a CONFLICTED intent for the conflict UI; it is never
/// overwritten and never resolved by timestamp (FR-020). The generic
/// `/sync/record/grades` envelope is gone.
///
/// [api], [enqueueSync], [tenantId] and [userId] are accepted only so the
/// existing caller compiles until it passes [intents]; they are not used
/// for any write. Without [intents] the save is refused (deny by default).
Future<VersionedGradeSaveResult> saveVersionedGradesOnline({
  required ApiClient api,
  required StampedEnqueueBatch enqueueSync,
  required Map<String, dynamic> payload,
  required String tenantId,
  required String userId,
  IntentSaveContext? intents,
}) async {
  // Same write-contract preflight GradeSaveService.save runs: an over-long
  // label or unresolved section is refused here, never retained as poison.
  final validationError = validateGradeSavePayload(payload);
  if (validationError != null) {
    return VersionedGradeSaveResult(
      success: false,
      acceptedStudentIds: const {},
      errorMessage: validationError,
    );
  }
  if (intents == null) {
    return const VersionedGradeSaveResult(
      success: false,
      acceptedStudentIds: {},
      errorMessage: _gradeIntentsUnwired,
    );
  }
  final partition = intents.partition();
  // The caller captured its owner before this call; a different session now
  // must not file the marks under someone else.
  if (partition == null ||
      partition.principalId != userId ||
      partition.tenantId != tenantId) {
    return VersionedGradeSaveResult(
      success: false,
      acceptedStudentIds: const {},
      errorMessage:
          const IntentRefusal(IntentRefusalReason.missingScope).userMessage,
    );
  }
  final rows =
      (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
  final intentByStudent = <String, String>{};
  for (final row in rows) {
    final studentId = row['student_id'] as String;
    try {
      final intent = await intents.author.author(
        partition: partition,
        operationId: IntentOperationId.gradeUpsert.wireId,
        recordId: _gradeRecordId(payload, studentId),
        payload: {
          'student_id': studentId,
          'subject_id': payload['subject_id'],
          'assessment_id': payload['assessment_id'],
          'class_section_id': row['class_section_id'],
          'term_id': payload['term_id'],
          // grades.marks_obtained is Decimal(6,2); kept verbatim.
          'marks_obtained': row['marks_obtained'] as num,
          // grades.max_marks is an Int column validated with @IsInt.
          'max_marks': (row['max_marks'] as num).round(),
          'letter_grade': row['letter_grade'],
          'remarks': row['remarks'],
        },
        baseVersion: row['base_updated_at'] as String,
      );
      intentByStudent[studentId] = intent.intentId;
    } on IntentRefusal catch (refusal) {
      // Rows retained before this one stay retained and visible.
      return VersionedGradeSaveResult(
        success: false,
        savedOffline: intentByStudent.isNotEmpty,
        acceptedStudentIds: intentByStudent.keys.toSet(),
        errorMessage: refusal.userMessage,
      );
    }
  }
  if (!intents.isOnline()) {
    return VersionedGradeSaveResult(
      success: true,
      savedOffline: true,
      acceptedStudentIds: intentByStudent.keys.toSet(),
    );
  }
  final states = await intents.sendNow(intentByStudent.values);
  final committed = <String>{};
  String? attention;
  for (final entry in intentByStudent.entries) {
    final state = states[entry.value];
    switch (intentSaveVerdict(state)) {
      case IntentSaveVerdict.saved:
        committed.add(entry.key);
      case IntentSaveVerdict.queued:
        break;
      case IntentSaveVerdict.attention:
        attention ??= intentAttentionMessage(state);
    }
  }
  return VersionedGradeSaveResult(
    success: attention == null,
    savedOffline: committed.length < intentByStudent.length,
    acceptedStudentIds: intentByStudent.keys.toSet(),
    committedOnlineStudentIds: committed,
    errorMessage: attention,
  );
}

/// The same deterministic grade row id the legacy queue used, so a
/// correction targets the row the server already holds.
String _gradeRecordId(Map<String, dynamic> payload, String studentId) =>
    const Uuid().v5(
      Namespace.url.value,
      'grade:${payload['assessment_id']}:$studentId:${payload['term_id']}',
    );
