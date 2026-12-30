import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/auth/role_implications.dart';
import '../../../l10n/l10n_context.dart';
import '../domain/grade_numeric_values.dart';
import '../domain/grade_letter_display.dart';
import '../providers/grades_view_provider.dart';

export '../providers/grades_view_provider.dart' show gradesProvider;

class GradesScreen extends ConsumerWidget {
  const GradesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final gradesAsync = ref.watch(gradesProvider);

    final authState = ref.watch(authProvider);
    final canEnterGrades = expandRoleImplications(authState.roles).any(
      (r) => r == 'teacher' || r == 'admin',
    );

    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.grades)),
      floatingActionButton: canEnterGrades
          ? FloatingActionButton.extended(
              onPressed: () => context.push('/grades/entry'),
              icon: const Icon(Icons.edit),
              label: Text(context.l10n.enterGrades),
            )
          : null,
      body: gradesAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              Text(context.l10n.failedLoadGrades),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () => ref.invalidate(gradesProvider),
                child: Text(context.l10n.retry),
              ),
            ],
          ),
        ),
        data: (grades) {
          if (grades.isEmpty) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.grade_outlined,
                    size: 64,
                    color: theme.colorScheme.primary,
                  ),
                  const SizedBox(height: 16),
                  Text(context.l10n.noGradesAvailable),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(gradesProvider),
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: grades.length,
              itemBuilder: (context, index) {
                final g = grades[index];
                final values = tryGradeNumericValues(g);
                if (values == null) {
                  // Defensive boundary for overridden/stale providers: never
                  // render a malformed row as the believable grade 0/100.
                  return Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      leading: const Icon(Icons.error_outline),
                      title: Text(context.l10n.failedLoadGrades),
                    ),
                  );
                }
                final score = values.score.toDouble();
                final total = values.total.toDouble();
                final pct = (score / total * 100).round();
                // A missing letter is routine and the tenant's grading scale is
                // configurable. A global percentage ladder fabricated a result
                // the school never assigned, so preserve "no letter" instead.
                final grade = authoritativeGradeLetter(g['letter_grade']);
                final gradeColor = grade == null
                    ? theme.colorScheme.onSurfaceVariant
                    : _gradeColor(grade);

                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: gradeColor.withValues(alpha: 0.15),
                      child: Text(
                        grade ?? '—',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          color: gradeColor,
                        ),
                      ),
                    ),
                    title: Text(
                      g['subject_name'] as String? ??
                          g['name'] as String? ??
                          context.l10n.subjectFallback,
                    ),
                    // Staff rows carry the student's name (tenant-wide
                    // list); self-service rows fall back to teacher.
                    subtitle: Text(
                      '$pct% · ${g['student_name'] ?? g['teacher_name'] ?? ''}',
                    ),
                    trailing: Text(
                      '$score/${total.toInt()}',
                      style: theme.textTheme.bodySmall,
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }

  Color _gradeColor(String grade) {
    switch (grade.isEmpty ? '' : grade[0]) {
      case 'A':
        return Colors.green;
      case 'B':
        return Colors.blue;
      case 'C':
        return Colors.orange;
      default:
        return Colors.red;
    }
  }
}
