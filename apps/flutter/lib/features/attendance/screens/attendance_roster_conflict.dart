/// Roster-conflict and custody-state screen for a replayed attendance intent
/// (FR-008). It shows the preserved intent; it never resolves, merges or
/// defaults anything by itself. The teacher reviews against the current roster
/// in the normal register, where every learner must be marked deliberately.
library;

import 'package:material_ui/material_ui.dart';

import 'attendance_marks.dart';
import 'attendance_roster_conflict_model.dart';

export 'attendance_roster_conflict_model.dart';

const _copy = <AttendanceIntentState, (String, String)>{
  AttendanceIntentState.conflict: (
    'The class list changed',
    'Your marks were kept exactly as you made them and were not sent. Review '
        'them against the current class list. Learners you did not see are '
        'unmarked; nobody is marked present for you.',
  ),
  AttendanceIntentState.locked: (
    'Saved by another account',
    'This register was saved on this device by another account. It stays '
        'locked and is not shown. Sign in as that account to send it.',
  ),
  AttendanceIntentState.repair: (
    'This register needs repair',
    'The device could not finish storing this register. Your marks are kept '
        'but cannot be sent yet. Free some space or reopen the app, then retry.',
  ),
  AttendanceIntentState.lost: (
    'Unsent marks were lost',
    'The marks saved on this device are no longer here. Only registers the '
        'school has confirmed are kept. Take this register again.',
  ),
};

class AttendanceRosterConflictView extends StatelessWidget {
  final AttendanceIntentState state;

  /// Present only for [AttendanceIntentState.conflict].
  final AttendanceRosterConflict? conflict;

  /// Learner names by id for the current roster; unknown ids show the id.
  final Map<String, String> learnerNames;

  /// Opens the register on the current roster with the kept marks.
  final VoidCallback? onReview;

  /// Leaves the intent queued as a conflict.
  final VoidCallback? onKeep;

  const AttendanceRosterConflictView({
    super.key,
    required this.state,
    this.conflict,
    this.learnerNames = const {},
    this.onReview,
    this.onKeep,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final (title, body) = _copy[state]!;
    // Another principal's intent is never rendered, not even a count.
    final detail = state == AttendanceIntentState.conflict ? conflict : null;
    return Padding(
      key: Key('attendance-intent-${state.name}'),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(title, style: theme.textTheme.titleMedium),
          const SizedBox(height: 8),
          Text(body, style: theme.textTheme.bodyMedium),
          if (detail != null) ..._conflictDetail(theme, detail),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              if (state == AttendanceIntentState.conflict && onKeep != null)
                TextButton(
                  onPressed: onKeep,
                  child: const Text('Keep for later'),
                ),
              if (state == AttendanceIntentState.conflict && onReview != null)
                FilledButton(
                  onPressed: onReview,
                  child: const Text('Review marks'),
                ),
            ],
          ),
        ],
      ),
    );
  }

  List<Widget> _conflictDetail(ThemeData theme, AttendanceRosterConflict c) {
    String name(String id) => learnerNames[id] ?? id;
    final unmarked = c.unmarkedLearners.toList()..sort();
    final removed = c.removedLearners.toList()..sort();
    return [
      const SizedBox(height: 12),
      Text(
        'Kept marks: ${c.intentMarks.length}',
        style: theme.textTheme.bodySmall,
      ),
      if (c.serverRoster == null)
        Text(
          'Reload the class list to see who changed.',
          style: theme.textTheme.bodySmall,
        ),
      if (unmarked.isNotEmpty) ...[
        const SizedBox(height: 8),
        Text(
          'New on the list ($attendanceUnmarkedLabel)',
          style: theme.textTheme.labelLarge,
        ),
        for (final id in unmarked)
          Text('• ${name(id)}', key: Key('attendance-conflict-unmarked-$id')),
      ],
      if (removed.isNotEmpty) ...[
        const SizedBox(height: 8),
        Text('No longer on the list', style: theme.textTheme.labelLarge),
        for (final id in removed)
          Text('• ${name(id)}', key: Key('attendance-conflict-removed-$id')),
      ],
    ];
  }
}
