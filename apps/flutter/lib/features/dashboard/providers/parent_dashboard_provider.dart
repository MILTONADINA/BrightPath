import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../grades/screens/grades_screen.dart';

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

  /// Uses the official grade when supplied, with a legacy percentage fallback.
  String get letter {
    if (authoritativeLetter != null) return authoritativeLetter!;
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  }
}

/// The most recent graded assessments for the signed-in parent's child,
/// reusing the shared [gradesProvider]. Capped to keep the card compact.
/// Empty list → the card shows a calm empty state (no fake grades).
final parentRecentGradesProvider =
    FutureProvider.autoDispose<List<ParentGrade>>((ref) async {
  final assessments = await ref.watch(gradesProvider.future);

  final grades = assessments.map((g) {
    final score = (g['score'] as num?)?.toDouble() ?? 0;
    final total = (g['total_marks'] as num?)?.toDouble() ?? 100;
    final pct = total > 0 ? (score / total * 100).round() : 0;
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
