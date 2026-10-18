import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../grades/screens/grades_screen.dart';
import '../../grades/domain/grade_numeric_values.dart';

/// One subject result for the parent's recent-grades summary, derived from the
/// real grades feed (`GET /grades/assessments`).
class ParentGrade {
  final String subject;
  final int percentage;
  final String? authoritativeLetter;

  const ParentGrade({
    required this.subject,
    required this.percentage,
    this.authoritativeLetter,
  });

  /// The backend-assigned tenant-scale letter, or null when none was stored.
  String? get letter {
    final normalized = authoritativeLetter?.trim();
    return normalized == null || normalized.isEmpty ? null : normalized;
  }
}

/// The most recent graded assessments for the signed-in parent's child,
/// reusing the shared [gradesProvider]. Capped to keep the card compact.
/// Empty list → the card shows a calm empty state (no fake grades).
final parentRecentGradesProvider =
    FutureProvider.autoDispose<List<ParentGrade>>((ref) async {
  final assessments = await ref.watch(gradesProvider.future);

  final grades = assessments.map((g) {
    final values = requireGradeNumericValues(g);
    final pct = (values.score / values.total * 100).round();
    final subject =
        g['subject_name'] as String? ?? g['name'] as String? ?? 'Subject';
    return ParentGrade(
      subject: subject,
      percentage: pct,
      authoritativeLetter: g['letter_grade'] as String?,
    );
  }).toList();

  // Show at most the three most recent so the dashboard card stays compact.
  return grades.take(3).toList();
});
