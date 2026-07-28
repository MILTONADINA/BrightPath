import '../../../shared/utils/uuid_validation.dart';

/// Returns an actionable error when a grade payload cannot satisfy either the
/// online CreateGradeDto or the offline SyncPushGradeDto contract.
///
/// Validation runs before both paths so a missing per-student section never
/// becomes a 403 online or a five-retry dead letter offline.
String? validateGradeSavePayload(Map<String, dynamic> payload) {
  final rawGrades = payload['grades'];
  if (rawGrades is! List || rawGrades.isEmpty) return null;

  // Hard-validate FK ids BEFORE enqueueing: SyncPushGradeDto is @IsUUID()
  // on every FK, so an empty OR non-UUID subject/term/section/assessment
  // would 400 forever on every replay (poison op) and silently lose the
  // marks. F-023: replay updated_at.
  if (!isUuid(payload['subject_id']?.toString() ?? '') ||
      !isUuid(payload['term_id']?.toString() ?? '') ||
      !isUuid(payload['assessment_id']?.toString() ?? '')) {
    return 'Cannot save grades — the assessment is missing a valid '
        'subject or term. Refresh and retry.';
  }

  // Same poison-op guard per grade: a non-UUID student id or marks outside
  // the DTO's @Min(0)/@Max(9999.99) range fails every replay.
  for (final rawGrade in rawGrades) {
    if (rawGrade is! Map) {
      return 'Cannot save grades — an entry is malformed. Refresh and retry.';
    }
    final sectionId = rawGrade['class_section_id']?.toString() ?? '';
    if (!isUuid(sectionId)) {
      return 'Cannot save grades — a student class section could not be '
          'resolved. Refresh the roster and retry.';
    }
    final marks = rawGrade['marks_obtained'];
    if (!isUuid(rawGrade['student_id']?.toString() ?? '') ||
        marks is! num ||
        marks < 0 ||
        marks > 9999.99) {
      return 'Cannot save grades — an entry has an invalid student or '
          'out-of-range marks. Correct it and retry.';
    }
  }
  return null;
}
