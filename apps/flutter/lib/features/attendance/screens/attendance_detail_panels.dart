import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/ux/semantic_status_tokens.dart';
import '../../../l10n/l10n_context.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../correction/attendance_committed_marks.dart';
import '../correction/committed_attendance_mark.dart';
import 'attendance_marking_body.dart';
import 'attendance_session_gate.dart';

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
///
/// A committed register is not re-marked here. When the screen holds
/// committed marks with their correction facts ([committedMarks]), each is
/// listed read-only with "Correct with reason" (feature 41 FR-008).
class AttendanceAlreadyMarkedPanel extends StatelessWidget {
  final String className;
  final List<CommittedAttendanceMark> committedMarks;

  const AttendanceAlreadyMarkedPanel({
    super.key,
    required this.className,
    this.committedMarks = const [],
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final summary = Column(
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
          style: theme.textTheme.titleMedium
              ?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 4),
        Text(
          context.l10n.attendanceAlreadyMarked,
          style: theme.textTheme.bodySmall?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
      ],
    );
    if (committedMarks.isEmpty) return Center(child: summary);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        summary,
        const SizedBox(height: 24),
        AttendanceCommittedMarksList(marks: committedMarks),
      ],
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
    return AttendanceSessionGate(
      classId: classId,
      builder: (sessionId) => AttendanceMarkingBody(
        classId: classId,
        className: className,
        studentCount: studentCount,
        configuredSessionId: sessionId,
      ),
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
      body: AttendanceSessionGate(
        classId: classId,
        builder: (sessionId) => AttendanceMarkingBody(
          classId: classId,
          className: className,
          studentCount: studentCount,
          configuredSessionId: sessionId,
          useSafeArea: true,
          onSaved: (a, b) {
            if (context.mounted) Navigator.pop(context);
          },
        ),
      ),
    );
  }
}
