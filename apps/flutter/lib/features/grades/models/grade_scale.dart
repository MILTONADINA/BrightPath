class GradeScaleBand {
  final String grade;
  final double minScore;

  const GradeScaleBand({required this.grade, required this.minScore});

  factory GradeScaleBand.fromJson(Map<String, dynamic> json) {
    final grade = (json['grade'] ?? json['letter'])?.toString().trim() ?? '';
    final rawMin = json['min_score'] ?? json['minScore'];
    final minScore =
        rawMin is num ? rawMin.toDouble() : double.tryParse('$rawMin');
    if (grade.isEmpty || minScore == null || !minScore.isFinite) {
      throw const FormatException('Invalid grade scale band');
    }
    return GradeScaleBand(grade: grade, minScore: minScore);
  }

  Map<String, dynamic> toJson() => {
        'grade': grade,
        'min_score': minScore,
      };
}

const defaultGradeScaleBands = <GradeScaleBand>[
  GradeScaleBand(grade: 'A', minScore: 90),
  GradeScaleBand(grade: 'B', minScore: 80),
  GradeScaleBand(grade: 'C', minScore: 70),
  GradeScaleBand(grade: 'D', minScore: 60),
  GradeScaleBand(grade: 'E', minScore: 50),
  GradeScaleBand(grade: 'F', minScore: 0),
];

/// Mirrors the backend grade-range algorithm: highest minimum first, with the
/// lowest configured band as the fallback below all declared minima.
String? gradeForMarks({
  required double marks,
  required double maxMarks,
  required List<GradeScaleBand>? bands,
}) {
  if (bands == null || bands.isEmpty) return null;
  final sorted = [...bands]..sort((a, b) => b.minScore.compareTo(a.minScore));
  if (maxMarks <= 0) return sorted.last.grade;
  final percentage = marks / maxMarks * 100;
  for (final band in sorted) {
    if (percentage >= band.minScore) return band.grade;
  }
  return sorted.last.grade;
}
