/// Reshapes the internal grade-save payload into the flat `CreateGradeDto[]`
/// array the backend `/grades/bulk-upsert` endpoint validates. Only the DTO's
/// whitelisted keys are emitted (the endpoint uses forbidNonWhitelisted, so a
/// stray key — e.g. class_section_id — would 400). Optional fields are omitted
/// when absent.
///
/// Extracted from [GradeSaveService] so the service stays within the Flutter
/// file-size budget while the R9-22 connectivity-only offline fallback was
/// added to `save()`.
List<Map<String, dynamic>> toCreateGradeDtos(Map<String, dynamic> payload) {
  final grades =
      (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
  return [
    for (final g in grades)
      {
        'tenant_id': payload['tenant_id'],
        'student_id': g['student_id'],
        'subject_id': payload['subject_id'],
        'assessment_id': payload['assessment_id'],
        // CreateGradeDto.class_id is persisted VERBATIM as
        // grades.class_section_id (grades-upsert.service.ts), so it must be
        // the assessment's class_sections.id — NOT the classes.id the screen
        // selected. Sending classes.id failed the class_sections FK on every
        // online bulk-upsert.
        'class_id': payload['class_section_id'] ?? payload['class_id'],
        'term_id': payload['term_id'],
        'marks_obtained': g['marks_obtained'],
        'max_marks': g['max_marks'],
        if (g['letter_grade'] != null) 'letter_grade': g['letter_grade'],
        if (g['points'] != null) 'points': g['points'],
        if (g['remarks'] != null) 'remarks': g['remarks'],
      },
  ];
}
