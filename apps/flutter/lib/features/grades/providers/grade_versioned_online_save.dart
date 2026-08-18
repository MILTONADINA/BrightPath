import 'package:dio/dio.dart';

import '../../../core/api/api_client.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_payloads.dart';
import '../../../core/offline/sync_retry_policy.dart';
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

/// Saves existing grade rows through the version-aware sync contract. Each
/// request carries the loaded `_base_updated_at`, so a concurrent correction
/// is rejected atomically instead of being overwritten by bulk upsert.
Future<VersionedGradeSaveResult> saveVersionedGradesOnline({
  required ApiClient api,
  required StampedEnqueueBatch enqueueSync,
  required Map<String, dynamic> payload,
  required String tenantId,
  required String userId,
}) async {
  // Same write-contract preflight GradeSaveService.save runs. This path never
  // goes through that service, yet its connectivity fallback enqueues sync ops
  // directly — so without this an over-long configured grade label (or an
  // unresolved section) became a poison op that 400s on every replay until it
  // dead-letters, losing the marks with no visible cause.
  final validationError = validateGradeSavePayload(payload);
  if (validationError != null) {
    return VersionedGradeSaveResult(
      success: false,
      acceptedStudentIds: const {},
      errorMessage: validationError,
    );
  }
  final rows =
      (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
  final operations = [
    for (final row in rows)
      SyncPayloads.gradeOp(
        studentId: row['student_id'] as String,
        subjectId: payload['subject_id'] as String,
        assessmentId: payload['assessment_id'] as String,
        classSectionId: row['class_section_id'] as String,
        termId: payload['term_id'] as String,
        marksObtained: row['marks_obtained'] as num,
        maxMarks: row['max_marks'] as num,
        tenantId: tenantId,
        userId: userId,
        letterGrade: row['letter_grade'] as String?,
        remarks: row['remarks'] as String?,
        baseUpdatedAt: row['base_updated_at'] as String,
      ),
  ];
  final accepted = <String>{};
  for (var index = 0; index < operations.length; index++) {
    final operation = operations[index];
    try {
      await api.post<void>('/sync/record/grades', data: operation.data);
      accepted.add(operation.data['student_id'] as String);
    } catch (error) {
      if (error is DioException && SyncRetryPolicy.isConnectivityError(error)) {
        try {
          await enqueueSync(operations.sublist(index));
          return VersionedGradeSaveResult(
            success: true,
            savedOffline: true,
            acceptedStudentIds: {
              ...accepted,
              for (final pending in operations.sublist(index))
                pending.data['student_id'] as String,
            },
            committedOnlineStudentIds: accepted,
          );
        } catch (queueError) {
          return VersionedGradeSaveResult(
            success: false,
            acceptedStudentIds: accepted,
            committedOnlineStudentIds: accepted,
            errorMessage: queueError is StateError
                ? queueError.message
                : queueError.toString(),
          );
        }
      }
      return VersionedGradeSaveResult(
        success: false,
        acceptedStudentIds: accepted,
        committedOnlineStudentIds: accepted,
        errorMessage: error.toString(),
      );
    }
  }
  return VersionedGradeSaveResult(
    success: true,
    acceptedStudentIds: accepted,
    committedOnlineStudentIds: accepted,
  );
}
