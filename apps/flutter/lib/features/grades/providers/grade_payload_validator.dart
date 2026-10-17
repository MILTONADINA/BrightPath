import '../../../shared/utils/uuid_validation.dart';

/// Hard cap on `letter_grade`, shared by BOTH grade-write contracts:
/// `CreateGradeDto.letter_grade` and `SyncPushGradeDto.letter_grade` are each
/// `@MaxLength(5)` because `grades.letter_grade` is `@db.VarChar(5)`.
///
/// The scale-configuration DTOs (`GradeScaleBandDto`, `GradeScaleItemDto`)
/// allow a 20-character label, so an administrator can legitimately configure
/// `Distinction` — and the app sends the configured label verbatim as an
/// explicit `letter_grade` the backend trusts rather than recomputes.
const maxGradeLetterLength = 5;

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
    // Same poison-op guard for the configured band label. A 6+ character
    // label is a legal grading-scale value but is rejected by BOTH write
    // contracts (@MaxLength(5)): online it is an opaque 400, and offline it
    // is enqueued and 400s on every replay until the op dead-letters and the
    // marks are lost with no visible cause. Name the fix instead.
    final letterGrade = rawGrade['letter_grade'];
    if (letterGrade is String && letterGrade.length > maxGradeLetterLength) {
      return 'Cannot save grades — the grading scale label "$letterGrade" is '
          'longer than $maxGradeLetterLength characters, which a grade record '
          'cannot store. Ask an administrator to shorten that band label in '
          'the grading scale, then retry.';
    }
  }
  return null;
}
