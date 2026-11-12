import 'package:flutter/material.dart';

import '../../../l10n/l10n_context.dart';

import 'attendance_models.dart';

/// The app's "no deliberate mark yet" value (FR-002: every learner starts here).
const attendanceUnmarked = 'unmarked';

/// English label for the unmarked state (pending localization; see open question).
const attendanceNotMarkedLabel = 'Not marked';

/// Localized label of a capture status.
String attendanceStatusLabel(BuildContext context, String status) =>
    switch (status) {
      'present' => context.l10n.present,
      'absent' => context.l10n.absent,
      'late' => context.l10n.late,
      'excused' => context.l10n.excused,
      _ => attendanceNotMarkedLabel,
    };

/// A single row in the student attendance list.
///
/// Shows one choice per enabled status. Nothing is marked by a tap on the row,
/// scrolling, focus or a gesture: only selecting a status chip marks, and the
/// clear button reverts the learner to unmarked before commit.
class AttendanceStudentRow extends StatelessWidget {
  final AttendanceStudent student;
  final String status;
  final List<String> enabledStatuses;
  final ValueChanged<String> onStatusSelected;

  const AttendanceStudentRow({
    super.key,
    required this.student,
    required this.status,
    required this.enabledStatuses,
    required this.onStatusSelected,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final marked = status != attendanceUnmarked;
    final current = attendanceStatusLabel(context, status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(color: theme.dividerColor, width: 0.5),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Semantics(
                  label: '${student.name}, $current',
                  excludeSemantics: true,
                  child: Text(
                    student.name,
                    style: theme.textTheme.bodyLarge?.copyWith(
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ),
              if (!marked)
                Text(
                  attendanceNotMarkedLabel,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              if (marked)
                IconButton(
                  tooltip: 'Clear mark for ${student.name}',
                  icon: const Icon(Icons.undo),
                  onPressed: () => onStatusSelected(attendanceUnmarked),
                ),
            ],
          ),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final option in enabledStatuses)
                Semantics(
                  label:
                      '${attendanceStatusLabel(context, option)} for ${student.name}',
                  selected: status == option,
                  button: true,
                  excludeSemantics: true,
                  child: ChoiceChip(
                    label: Text(attendanceStatusLabel(context, option)),
                    selected: status == option,
                    onSelected: (_) => onStatusSelected(option),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
