final class GradeNumericValues {
  final num score;
  final num total;

  const GradeNumericValues({required this.score, required this.total});
}

/// Decodes the mandatory numeric fields of a backend `grades` row.
/// Prisma Decimal scores arrive as strings; max marks are non-null in the
/// applied schema. A missing value is an invalid row, never an implicit 0/100.
GradeNumericValues requireGradeNumericValues(Map<String, dynamic> row) {
  final assessment = row['assessments'];
  final score = _asNum(row['score']) ?? _asNum(row['marks_obtained']);
  final total = _asNum(
    row['total_marks'] ??
        row['max_marks'] ??
        (assessment is Map ? assessment['max_marks'] : null),
  );
  if (score == null || total == null || total <= 0) {
    throw const FormatException('Grade row has invalid score or max marks');
  }
  return GradeNumericValues(score: score, total: total);
}

GradeNumericValues? tryGradeNumericValues(Map<String, dynamic> row) {
  try {
    return requireGradeNumericValues(row);
  } on FormatException {
    return null;
  }
}

num? _asNum(dynamic value) {
  if (value is num) return value;
  if (value is String) return num.tryParse(value);
  return null;
}
