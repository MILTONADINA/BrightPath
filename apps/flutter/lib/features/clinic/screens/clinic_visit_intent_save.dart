import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_partition.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/intent/intent_record.dart';
import '../../../core/offline/intent/intent_refusal.dart';
import '../../../core/offline/intent/intent_save_outcome.dart';

/// Result of a clinic-visit save operation.
class ClinicVisitSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const ClinicVisitSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// The visit date and time captured once on the tenant clock.
final class ClinicVisitOccurrence {
  final String date;
  final String time;

  ClinicVisitOccurrence.from(DateTime captured)
      : date = captured.toIso8601String().split('T').first,
        time = captured.toIso8601String().split('T').last.substring(0, 8);
}

/// The authored clinic-visit fields. Nothing here names a table, a tenant,
/// a school or a nurse: those are server-derived.
final class ClinicVisitDraft {
  final String studentId;
  final String complaint;
  final ClinicVisitOccurrence occurrence;
  final String? diagnosis;
  final String? treatment;
  final num? temperature;
  final String? notes;
  final bool? returnToClass;
  final String? status;

  const ClinicVisitDraft({
    required this.studentId,
    required this.complaint,
    required this.occurrence,
    this.diagnosis,
    this.treatment,
    this.temperature,
    this.notes,
    this.returnToClass,
    this.status,
  });

  /// The `clinic_visits.upsert` payload: only catalogue-allowlisted members.
  /// The visit id is the intent `record_id`; a correction's base version is
  /// the intent `base_version`, never a `_base_updated_at` payload member.
  Map<String, Object?> toIntentPayload() => {
        'student_id': studentId,
        'complaint': complaint,
        'visit_date': occurrence.date,
        'visit_time': occurrence.time,
        if (diagnosis != null && diagnosis!.isNotEmpty) 'diagnosis': diagnosis,
        if (treatment != null && treatment!.isNotEmpty) 'treatment': treatment,
        if (temperature != null) 'temperature': temperature,
        if (notes != null && notes!.isNotEmpty) 'notes': notes,
        if (returnToClass != null) 'return_to_class': returnToClass,
        if (status != null && status!.isNotEmpty) 'status': status,
      };

  /// The online `POST /clinic-visits` body for the same visit id.
  Map<String, dynamic> toCreateBody(String visitId) => {
        'id': visitId,
        ...toIntentPayload(),
      };
}

/// Retains ONE typed `clinic_visits.upsert` intent (feature 57, FR-008,
/// US-57.2) and sends it by `intent_id` only when [sendWhenOnline] is true
/// and the device is online.
///
/// [baseVersion] is the server version a correction was loaded at; it travels
/// as the intent `base_version` so a concurrent edit is a typed conflict.
/// A refusal is a failed save with nothing reported as saved.
Future<ClinicVisitSaveResult> saveClinicVisitIntent({
  required IntentSaveContext intents,
  required IntentPartition partition,
  required String visitId,
  required ClinicVisitDraft draft,
  String? baseVersion,
  bool sendWhenOnline = true,
}) async {
  final String intentId;
  try {
    final intent = await intents.author.author(
      partition: partition,
      operationId: IntentOperationId.clinicVisitUpsert.wireId,
      recordId: visitId,
      payload: draft.toIntentPayload(),
      baseVersion: baseVersion,
    );
    intentId = intent.intentId;
  } on IntentRefusal catch (refusal) {
    return ClinicVisitSaveResult(
      success: false,
      errorMessage: refusal.userMessage,
    );
  }
  if (!sendWhenOnline || !intents.isOnline()) {
    return const ClinicVisitSaveResult(success: true, savedOffline: true);
  }
  final Map<String, IntentState> states;
  try {
    states = await intents.sendNow([intentId]);
  } catch (_) {
    // Retained already; the dispatcher sends it later. No early commit.
    return const ClinicVisitSaveResult(success: true, savedOffline: true);
  }
  final state = states[intentId];
  return switch (intentSaveVerdict(state)) {
    IntentSaveVerdict.saved => const ClinicVisitSaveResult(success: true),
    IntentSaveVerdict.queued =>
      const ClinicVisitSaveResult(success: true, savedOffline: true),
    IntentSaveVerdict.attention => ClinicVisitSaveResult(
        success: false,
        errorMessage: intentAttentionMessage(state),
      ),
  };
}
