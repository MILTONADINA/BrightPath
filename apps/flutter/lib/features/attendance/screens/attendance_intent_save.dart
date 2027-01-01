import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_partition.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/intent/intent_record.dart';
import '../../../core/offline/intent/intent_refusal.dart';
import '../../../core/offline/intent/intent_save_outcome.dart';

/// Result of saving a register as a typed intent.
class AttendanceIntentResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const AttendanceIntentResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// Keeps a NEW register mark as one `attendance_records.upsert` intent and,
/// only when online, sends it by `intent_id` (feature 57, B-1).
///
/// [marks] is learner id to present, absent, late or excused. Tenant, school
/// and marker stay server-derived, so none of them is a payload member.
Future<AttendanceIntentResult> markAttendanceIntent({
  required IntentSaveContext intents,
  required IntentPartition partition,
  required String recordId,
  required String classId,
  required String date,
  required Map<String, String> marks,
}) =>
    _save(intents, partition, recordId, classId, date, marks, null);

/// Keeps a CORRECTION of a register as one intent. [baseVersion] is the
/// register version the sender saw: if somebody else changed it meanwhile the
/// server answers with a conflict and overwrites nothing (B-2).
Future<AttendanceIntentResult> correctAttendanceIntent({
  required IntentSaveContext intents,
  required IntentPartition partition,
  required String recordId,
  required String classId,
  required String date,
  required Map<String, String> marks,
  required String baseVersion,
}) =>
    _save(intents, partition, recordId, classId, date, marks, baseVersion);

Future<AttendanceIntentResult> _save(
  IntentSaveContext intents,
  IntentPartition partition,
  String recordId,
  String classId,
  String date,
  Map<String, String> marks,
  String? baseVersion,
) async {
  final String intentId;
  try {
    final intent = await intents.author.author(
      partition: partition,
      operationId: IntentOperationId.attendanceUpsert.wireId,
      recordId: recordId,
      payload: {
        'class_id': classId,
        'date': date,
        'entries': [
          for (final mark in marks.entries)
            {'student_id': mark.key, 'status': mark.value},
        ],
      },
      baseVersion: baseVersion,
    );
    intentId = intent.intentId;
  } on IntentRefusal catch (refusal) {
    return AttendanceIntentResult(
      success: false,
      errorMessage: refusal.userMessage,
    );
  }
  const queued = AttendanceIntentResult(success: true, savedOffline: true);
  if (!intents.isOnline()) return queued;
  final Map<String, IntentState> states;
  try {
    states = await intents.sendNow([intentId]);
  } catch (_) {
    // Already retained; the dispatcher sends it later. Never claim a commit.
    return queued;
  }
  final state = states[intentId];
  return switch (intentSaveVerdict(state)) {
    IntentSaveVerdict.saved => const AttendanceIntentResult(success: true),
    IntentSaveVerdict.queued => queued,
    IntentSaveVerdict.attention => AttendanceIntentResult(
        success: false,
        errorMessage: intentAttentionMessage(state),
      ),
  };
}
