import 'package:flutter/material.dart';

import '../../../l10n/l10n_context.dart';

import 'attendance_models.dart';

/// A single row in the student attendance list.
///
/// Displays the student name with a present/absent icon and an "ABSENT" badge
/// when the student is marked absent. Tapping the row toggles the status.
class AttendanceStudentRow extends StatelessWidget {
  final AttendanceStudent student;
  final bool isPresent;
  final String? status;
  final VoidCallback onToggle;

  const AttendanceStudentRow({
    super.key,
    required this.student,
    required this.isPresent,
    this.status,
    required this.onToggle,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return InkWell(
      onTap: onToggle,
      child: Container(
        height: 56,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(color: theme.dividerColor, width: 0.5),
          ),
          color: isPresent ? null : Colors.red.withValues(alpha: 0.05),
        ),
        child: Row(
          children: [
            Icon(
              isPresent ? Icons.check_circle : Icons.cancel,
              color: isPresent ? Colors.green : Colors.red,
              size: 24,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                student.name,
                style: theme.textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w500,
                  decoration: isPresent ? null : TextDecoration.lineThrough,
                  color: isPresent ? null : Colors.red,
                ),
              ),
            ),
            if (!isPresent) _AttendanceStatusBadge(status ?? 'absent'),
          ],
        ),
      ),
    );
  }
}

class _AttendanceStatusBadge extends StatelessWidget {
  final String status;

  const _AttendanceStatusBadge(this.status);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: Colors.red.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        switch (status) {
          'late' => context.l10n.late,
          'excused' => context.l10n.excused,
          _ => context.l10n.absent,
        }
            .toUpperCase(),
        style: const TextStyle(
          color: Colors.red,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
