import '../../../core/offline/sync_operation.dart';
import '../models/grade_entry.dart';

/// Applies the newest unresolved grade intent for this exact owner and
/// assessment over an older SQLite editing snapshot.
List<GradeEntryModel> overlayPendingGradeEntries({
  required List<GradeEntryModel> entries,
  required Iterable<SyncOperation> operations,
  required String tenantId,
  required String userId,
  required String assessmentId,
}) {
  final newestByStudent = <String, SyncOperation>{};
  for (final operation in operations) {
    if (operation.table != 'grades' ||
        operation.tenantId != tenantId ||
        operation.userId != userId ||
        operation.data['assessment_id'] != assessmentId ||
        operation.status == SyncStatus.conflicted ||
        (operation.status == SyncStatus.syncing && operation.superseded)) {
      continue;
    }
    final studentId = operation.data['student_id'];
    final marks = gradeEntryNum(operation.data['marks_obtained']);
    if (studentId is! String || studentId.isEmpty || marks == null) continue;
    final previous = newestByStudent[studentId];
    if (previous == null || operation.timestamp >= previous.timestamp) {
      newestByStudent[studentId] = operation;
    }
  }

  return [
    for (final entry in entries)
      _applyOperation(entry, newestByStudent[entry.studentId]),
  ];
}

GradeEntryModel _applyOperation(
  GradeEntryModel entry,
  SyncOperation? operation,
) {
  if (operation == null) return entry;
  final marks = gradeEntryNum(operation.data['marks_obtained'])!.toDouble();
  return GradeEntryModel(
    studentId: entry.studentId,
    studentName: entry.studentName,
    admissionNumber: entry.admissionNumber,
    marksObtained: marks,
    maxMarks: entry.maxMarks,
    letterGrade: operation.data['letter_grade'] as String? ??
        GradeEntryModel.calculateLetterGrade(marks, entry.maxMarks),
    remarks: operation.data.containsKey('remarks')
        ? operation.data['remarks'] as String?
        : entry.remarks,
  );
}

num? gradeEntryNum(dynamic value) {
  if (value is num) return value;
  return value is String ? num.tryParse(value) : null;
}
