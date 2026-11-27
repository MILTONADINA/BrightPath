class AssessmentRequiredFields {
  final String id;
  final String name;
  final int maxMarks;

  const AssessmentRequiredFields({
    required this.id,
    required this.name,
    required this.maxMarks,
  });
}

/// Validates the non-null fields returned for an `assessments` database row.
///
/// A missing max cannot fall back to the schema's insert default: this is an
/// existing row, and inventing 100 would change the scale used for grade entry.
AssessmentRequiredFields requireAssessmentFields(Map<String, dynamic> json) {
  final id = json['id'];
  final name = json['name'];
  final maxMarks = json['max_marks'];
  if (id is! String || id.trim().isEmpty) {
    throw const FormatException('Assessment id must be a non-empty string');
  }
  if (name is! String || name.trim().isEmpty) {
    throw const FormatException('Assessment name must be a non-empty string');
  }
  if (maxMarks is! int || maxMarks <= 0) {
    throw const FormatException(
      'Assessment max_marks must be a positive integer',
    );
  }
  return AssessmentRequiredFields(id: id, name: name, maxMarks: maxMarks);
}
