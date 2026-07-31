/// Resolves the genuine `class_sections.id` for each student in a class roster.
///
/// `GET /students?class_id=...` is filtered by a parent `classes.id`, and each
/// returned row carries active `student_enrollments[].class_sections`. A parent
/// class can have multiple streams and repeated term enrollments, so the
/// section must be resolved per student and assessment term.
/// Zero or multiple distinct matches are deliberately omitted: guessing either
/// would create a grade against the wrong enrollment.
Map<String, String> resolveGradeSectionsByStudent(
  List<Map<String, dynamic>> students,
  String parentClassId, {
  String? assessmentTermId,
}) {
  final resolved = <String, String>{};
  for (final student in students) {
    final studentId = (student['student_id'] ?? student['id'])?.toString();
    final enrollments = student['student_enrollments'];
    if (studentId == null || enrollments is! List) continue;

    final matchingSectionIds = <String>{};
    final yearWideSectionIds = <String>{};
    for (final enrollment in enrollments) {
      if (enrollment is! Map) continue;
      final section = enrollment['class_sections'];
      if (section is! Map) continue;
      final parent = section['classes'];
      if (parent is! Map || parent['id']?.toString() != parentClassId) continue;
      final sectionId = section['id']?.toString();
      if (sectionId != null && sectionId.isNotEmpty) {
        final enrollmentTermId = enrollment['term_id']?.toString();
        if (assessmentTermId == null || enrollmentTermId == assessmentTermId) {
          matchingSectionIds.add(sectionId);
        } else if (enrollmentTermId == null) {
          // Some schools enroll once for the academic year. Use that row only
          // when no exact assessment-term enrollment exists.
          yearWideSectionIds.add(sectionId);
        }
      }
    }
    final candidates =
        matchingSectionIds.isNotEmpty ? matchingSectionIds : yearWideSectionIds;
    if (candidates.length == 1) {
      resolved[studentId] = candidates.single;
    }
  }
  return resolved;
}
