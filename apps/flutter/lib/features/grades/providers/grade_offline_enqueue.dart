import '../../../core/offline/sync_payloads.dart';
import '../../../offline/typed_outbox_author.dart' show TypedEnqueueRefused;
import '../../../core/offline/sync_queue.dart';

typedef GradeOperationEnqueue = Future<void> Function(
  List<SyncOperation> operations,
);

Future<void> enqueueOfflineGradePayload({
  required Map<String, dynamic> payload,
  required String tenantId,
  required String authorId,
  required GradeOperationEnqueue enqueue,
}) async {
  final grades =
      (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
  final subjectId = payload['subject_id'] as String?;
  final termId = payload['term_id'] as String?;
  final baseDefault = payload['base_updated_at'] as String?;
  await enqueue([
    for (final grade in grades)
      SyncPayloads.gradeOp(
        studentId: grade['student_id'] as String,
        subjectId: subjectId!,
        assessmentId: payload['assessment_id'] as String,
        classSectionId: grade['class_section_id'] as String,
        termId: termId!,
        marksObtained: grade['marks_obtained'] as num,
        maxMarks: grade['max_marks'] as num,
        letterGrade: grade['letter_grade'] as String?,
        remarks: grade['remarks'] as String?,
        tenantId: tenantId,
        userId: authorId,
        baseUpdatedAt: (grade['base_updated_at'] as String?) ?? baseDefault,
      ),
  ]);
}

/// The user-facing reason a refused offline grade save shows. A refusal such as
/// [TypedEnqueueRefused] carries the plain "not available offline, nothing was
/// saved" text; a queue-full [StateError] carries its actionable guidance.
String offlineGradeSaveFailure(Object error, Object? originalError) {
  if (error is StateError) return error.message;
  if (error is TypedEnqueueRefused) return error.reason;
  return originalError?.toString() ?? 'Failed to save grades';
}
