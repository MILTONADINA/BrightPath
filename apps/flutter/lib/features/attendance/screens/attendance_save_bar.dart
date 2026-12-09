import 'package:material_ui/material_ui.dart';

import '../../../core/ux/reachable_action_bar.dart';
import '../../../l10n/l10n_context.dart';

/// Bottom bar with present/absent counts and the save action.
///
/// Feature 40 FR-002: the save action is the screen's primary action and sits
/// in the bottom thumb zone at full width ([ReachablePrimaryAction]), so it is
/// one-hand reachable in both left-to-right and right-to-left layouts, is at
/// least 48 dp tall and grows with text scale rather than clipping. While
/// [isSaving] the action is disabled to prevent a duplicate submission.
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

  /// Key of the primary save action, for tests and reach measurements.
  static const Key primaryActionKey = Key('attendance-save-primary');

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final content = Padding(
      padding: const EdgeInsetsDirectional.all(16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            context.l10n.attendanceCountSummary(presentCount, absentCount),
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
          if (unmarkedCount > 0)
            Text(
              '$unmarkedCount not marked. Mark every learner before saving.',
              key: const Key('attendance-unmarked-count'),
              style: theme.textTheme.bodySmall
                  ?.copyWith(color: theme.colorScheme.error),
            ),
          const SizedBox(height: 8),
          ReachablePrimaryAction(
            key: primaryActionKey,
            label: context.l10n.saveAttendance,
            // Disabled until every learner is marked (feature 01 FR-002).
            onPressed: unmarkedCount > 0 ? null : onSave,
            busy: isSaving,
          ),
        ],
      ),
    );

    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border(
          top: BorderSide(color: theme.colorScheme.outlineVariant, width: 1),
        ),
      ),
      child: useSafeArea ? SafeArea(top: false, child: content) : content,
    );
  }
}
