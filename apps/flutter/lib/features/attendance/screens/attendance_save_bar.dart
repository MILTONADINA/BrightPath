import 'package:flutter/material.dart';

import '../../../l10n/l10n_context.dart';

/// Bottom bar with present/absent counts and a save button.
///
/// When [isSaving] is true, the button shows a progress indicator and is
/// disabled to prevent duplicate submissions.
class AttendanceSaveBar extends StatelessWidget {
  final int presentCount;
  final int absentCount;

  /// Learners still unmarked; save is blocked while this is above zero.
  final int unmarkedCount;
  final bool isSaving;

  /// Null disables save (an unmarked learner, a conflict or no server roster).
  final VoidCallback? onSave;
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
          if (unmarkedCount > 0)
            Text(
              '$unmarkedCount not marked. Mark every learner before saving.',
              style: theme.textTheme.bodySmall
                  ?.copyWith(color: theme.colorScheme.error),
            ),
          const SizedBox(height: 8),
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
