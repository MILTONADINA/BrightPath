class GradeScaleBand {
  final String grade;
  final double minScore;

  /// Whether the administrator has this band switched on.
  ///
  /// `GET /grading/scale` returns the stored `grade_ranges` objects verbatim,
  /// and each carries `is_active` (see GradeScaleBandDto / GradeScaleItemDto).
  /// Dropping the flag here made a deactivated band indistinguishable from a
  /// live one, so a mark landing in that band was labelled — and persisted via
  /// the explicit `letter_grade` the bulk upsert trusts — with a grade the
  /// administrator had switched off.
  final bool isActive;

  const GradeScaleBand({
    required this.grade,
    required this.minScore,
    this.isActive = true,
  });

  factory GradeScaleBand.fromJson(Map<String, dynamic> json) {
    final grade = (json['grade'] ?? json['letter'])?.toString().trim() ?? '';
    final rawMin = json['min_score'] ?? json['minScore'];
    final minScore =
        rawMin is num ? rawMin.toDouble() : double.tryParse('$rawMin');
    if (grade.isEmpty || minScore == null || !minScore.isFinite) {
      throw const FormatException('Invalid grade scale band');
    }
    return GradeScaleBand(
      grade: grade,
      minScore: minScore,
      isActive: _isActiveFromJson(json),
    );
  }

  Map<String, dynamic> toJson() => {
        'grade': grade,
        'min_score': minScore,
        // Persisted so the offline scale cache round-trips the flag: a band
        // deactivated online must stay deactivated after an app restart.
        'is_active': isActive,
      };
}

/// A band is active unless the tenant scale explicitly deactivates it.
///
/// `is_active` is optional in both scale-write DTOs and the single-band upsert
/// defaults it to `true`, so an absent/null flag means "never configured" and
/// must not silently disable an existing band. Only an explicit false — as a
/// JSON bool, or as the string form some stored `grade_ranges` rows carry —
/// deactivates it.
bool _isActiveFromJson(Map<String, dynamic> json) {
  final raw = json['is_active'] ?? json['isActive'];
  if (raw == null) return true;
  if (raw is bool) return raw;
  return raw.toString().trim().toLowerCase() != 'false';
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
///
/// Deactivated bands are excluded before any selection happens — including
/// from the below-all-minima fallback — so a band an administrator switched
/// off can never be chosen for a mark nor sent as `letter_grade`. When every
/// stored band is retired, the backend falls through to its default A–F ladder;
/// Flutter must do the same before sending an explicit `letter_grade`.
String? gradeForMarks({
  required double marks,
  required double maxMarks,
  required List<GradeScaleBand>? bands,
}) {
  if (bands == null || bands.isEmpty) return null;
  final active = bands.where((band) => band.isActive).toList();
  final sorted = (active.isEmpty ? defaultGradeScaleBands : active).toList()
    ..sort((a, b) => b.minScore.compareTo(a.minScore));
  if (maxMarks <= 0) return sorted.last.grade;
  final percentage = marks / maxMarks * 100;
  for (final band in sorted) {
    if (percentage >= band.minScore) return band.grade;
  }
  return sorted.last.grade;
}
