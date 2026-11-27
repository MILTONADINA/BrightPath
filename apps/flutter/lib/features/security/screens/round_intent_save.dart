import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_partition.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/intent/intent_record.dart';
import '../../../core/offline/intent/intent_refusal.dart';
import '../../../core/offline/intent/intent_save_outcome.dart';

/// Result of a patrol-round save operation.
class RoundSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const RoundSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// The `security_rounds.upsert` payload. Every member is inside the closed
/// catalogue allowlist (`checkpoint`, `round_time`, `status`, `notes`): the
/// round id travels as the intent `record_id`, and tenant, school and officer
/// stay server-derived, so none of them is ever a payload member.
Map<String, Object?> roundIntentPayload({
  required String checkpoint,
  required DateTime occurredAt,
  String? status,
  String? notes,
}) =>
    {
      'checkpoint': checkpoint,
      'round_time': occurredAt.toUtc().toIso8601String(),
      if (status != null && status.isNotEmpty) 'status': status,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
    };

/// Retains ONE typed `security_rounds.upsert` intent and, only when online,
/// sends it by `intent_id` (feature 57, FR-008, US-57.2).
///
/// The intent is retained on this device before anything is reported. A
/// refusal (release profile disabled, unsupported payload, missing scope,
/// seal or storage failure) is a failed save with nothing reported as saved.
/// Only a server COMMITTED state is "saved"; anything retained but not yet
/// committed is "saved offline"; a conflict or authority change needs
/// attention and is never reported as a success.
Future<RoundSaveResult> saveRoundIntent({
  required IntentSaveContext intents,
  required IntentPartition partition,
  required String roundId,
  required String checkpoint,
  required DateTime occurredAt,
  String? status,
  String? notes,
}) async {
  final String intentId;
  try {
    final intent = await intents.author.author(
      partition: partition,
      operationId: IntentOperationId.securityRoundUpsert.wireId,
      recordId: roundId,
      payload: roundIntentPayload(
        checkpoint: checkpoint,
        occurredAt: occurredAt,
        status: status,
        notes: notes,
      ),
    );
    intentId = intent.intentId;
  } on IntentRefusal catch (refusal) {
    return RoundSaveResult(success: false, errorMessage: refusal.userMessage);
  }
  if (!intents.isOnline()) {
    return const RoundSaveResult(success: true, savedOffline: true);
  }
  final Map<String, IntentState> states;
  try {
    states = await intents.sendNow([intentId]);
  } catch (_) {
    // The intent is already retained; a failed foreground send leaves it
    // queued for the dispatcher. Never claim a server commit here.
    return const RoundSaveResult(success: true, savedOffline: true);
  }
  final state = states[intentId];
  return switch (intentSaveVerdict(state)) {
    IntentSaveVerdict.saved => const RoundSaveResult(success: true),
    IntentSaveVerdict.queued =>
      const RoundSaveResult(success: true, savedOffline: true),
    IntentSaveVerdict.attention => RoundSaveResult(
        success: false,
        errorMessage: intentAttentionMessage(state),
      ),
  };
}
