import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../grades/screens/grades_screen.dart' show gradesProvider;
import '../providers/parent_dashboard_provider.dart';
import 'dashboard_states.dart';

/// A titled section card used by the parent dashboard.
class ParentSectionCard extends StatelessWidget {
  final String title;
  final Widget child;
  final Widget? trailing;
  const ParentSectionCard({
    super.key,
    required this.title,
    required this.child,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  title,
                  style: theme.textTheme.titleMedium
                      ?.copyWith(fontWeight: FontWeight.w600),
                ),
                if (trailing != null) trailing!,
              ],
            ),
            const SizedBox(height: 12),
            child,
          ],
        ),
      ),
    );
  }
}

/// Recent grades card body, driven by [parentRecentGradesProvider]
/// (`/grades/assessments`). Loading / empty / error states, no fake grades.
class ParentGradesCard extends ConsumerWidget {
  const ParentGradesCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final gradesAsync = ref.watch(parentRecentGradesProvider);

    return ParentSectionCard(
      title: 'Recent Grades',
      trailing: TextButton(
        onPressed: () => context.go('/grades'),
        child: const Text('View All'),
      ),
      child: gradesAsync.when(
        loading: () => const DashboardLoading(),
        error: (_, __) => DashboardCardError(
          message: 'Could not load grades',
          // Invalidate the SOURCE gradesProvider: invalidating only the derived
          // parentRecentGradesProvider re-reads the source's cached AsyncError
          // and never re-fetches, so Retry would be a no-op.
          onRetry: () {
            ref.invalidate(gradesProvider);
            ref.invalidate(parentRecentGradesProvider);
          },
        ),
        data: (grades) {
          if (grades.isEmpty) {
            return const DashboardEmptyState(
              icon: Icons.grade_outlined,
              message: 'No grades published yet',
            );
          }
          return Column(
            children: grades.map((g) => _GradeRow(grade: g)).toList(),
          );
        },
      ),
    );
  }
}

class _GradeRow extends StatelessWidget {
  final ParentGrade grade;
  const _GradeRow({required this.grade});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final letter = grade.letter;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(
            child: Text(grade.subject, style: theme.textTheme.bodyMedium),
          ),
          if (letter != null) ...[
            Text(
              letter,
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: letter.startsWith('A') ? Colors.green : Colors.blue,
              ),
            ),
            const SizedBox(width: 8),
          ],
          Text(
            '${grade.percentage}%',
            style: theme.textTheme.bodySmall
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

/// Fees card. There is no parent "list my children" endpoint, so this links
/// into the real fee/payment flow rather than inventing a balance figure.
class ParentFeesCard extends StatelessWidget {
  const ParentFeesCard({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ParentSectionCard(
      title: 'Fees',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'View your child’s fee balance and pay via M-Pesa.',
            style: theme.textTheme.bodyMedium
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            // F-058: push (not go) so FeeBalanceScreen keeps a back affordance.
            onPressed: () => context.push('/payments/fees/current'),
            icon: const Icon(Icons.phone_android),
            label: const Text('View fees'),
            style: FilledButton.styleFrom(
              minimumSize: const Size(double.infinity, 48),
            ),
          ),
        ],
      ),
    );
  }
}
