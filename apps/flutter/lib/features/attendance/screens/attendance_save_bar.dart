import 'package:flutter/material.dart';

import '../../../l10n/l10n_context.dart';
import 'attendance_marks.dart';

/// Bottom bar with present/absent counts and a save button.
///
/// When [isSaving] is true, the button shows a progress indicator and is
/// disabled to prevent duplicate submissions.
class AttendanceSaveBar extends StatelessWidget {
  final int presentCount;
  final int absentCount;
  final int unmarkedCount;
  final bool isSaving;
  final VoidCallback onSave;
  final bool useSafeArea;

  const AttendanceSaveBar({
    super.key,
    required this.presentCount,
    required this.absentCount,
    this.unmarkedCount = 0,
    required this.isSaving,
    required this.onSave,
    this.useSafeArea = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final content = Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            context.l10n.attendanceCountSummary(presentCount, absentCount),
            style: theme.textTheme.bodySmall
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          if (unmarkedCount > 0) ...[
            const SizedBox(height: 4),
            Text(
              '$attendanceUnmarkedLabel: $unmarkedCount',
              key: const Key('attendance-unmarked-count'),
              style: theme.textTheme.bodySmall
                  ?.copyWith(color: theme.colorScheme.error),
            ),
          ],
          const SizedBox(height: 8),
          // FR-012: blocked until every learner carries a deliberate mark.
          FilledButton(
            onPressed: isSaving || unmarkedCount > 0 ? null : onSave,
            style: FilledButton.styleFrom(
              minimumSize: const Size(double.infinity, 48),
            ),
            child: isSaving
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : Text(
                    context.l10n.saveAttendance,
                    style: const TextStyle(fontSize: 16),
                  ),
          ),
        ],
      ),
    );

    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border(
          top: BorderSide(
            color: theme.colorScheme.outlineVariant,
            width: 1,
          ),
        ),
      ),
      child: useSafeArea ? SafeArea(child: content) : content,
    );
  }
}
