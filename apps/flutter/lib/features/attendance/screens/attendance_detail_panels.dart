import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/ux/semantic_status_tokens.dart';
import '../../../l10n/l10n_context.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../../../core/time/tenant_clock_provider.dart';
import 'attendance_marking_body.dart';

/// Empty state shown in the detail pane when no class is selected.
class AttendanceEmptyDetail extends StatelessWidget {
  const AttendanceEmptyDetail({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.touch_app_outlined,
            size: 48,
            color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 12),
          Text(
            context.l10n.selectClassToMarkAttendance,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

/// Panel shown in the detail pane when attendance is already marked.
class AttendanceAlreadyMarkedPanel extends StatelessWidget {
  final String className;

  const AttendanceAlreadyMarkedPanel({super.key, required this.className});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            BrightPathStatusTokens.of(context)
                .tokenFor(SemanticStatus.success)
                .icon,
            size: 56,
            color: BrightPathStatusTokens.of(context)
                .tokenFor(SemanticStatus.success)
                .foreground,
          ),
          const SizedBox(height: 16),
          Text(
            className,
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            context.l10n.attendanceAlreadyMarked,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

/// Inline mark-attendance panel for the desktop master-detail view.
///
/// Renders [AttendanceMarkingBody] directly without a Scaffold.
class MarkAttendancePanel extends ConsumerWidget {
  final String classId;
  final String className;
  final int studentCount;

  const MarkAttendancePanel({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return AttendanceMarkingBody(
      classId: classId,
      className: className,
      studentCount: studentCount,
    );
  }
}

/// Full-screen mark attendance screen used on mobile (pushed via Navigator).
class MarkAttendanceScreen extends ConsumerWidget {
  final String classId;
  final String className;
  final int studentCount;

  const MarkAttendanceScreen({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(className, style: const TextStyle(fontSize: 16)),
            Text(
              MaterialLocalizations.of(context)
                  .formatMediumDate(ref.watch(tenantClockProvider).now),
              style: TextStyle(
                fontSize: 12,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: AttendanceMarkingBody(
        classId: classId,
        className: className,
        studentCount: studentCount,
        useSafeArea: true,
        useAllPresentLabel: true,
        onSaved: (a, b) {
          if (context.mounted) Navigator.pop(context);
        },
      ),
    );
  }
}
