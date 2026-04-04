import 'package:flutter/material.dart';

import 'attendance_models.dart';

/// A single row in the student attendance list.
///
/// Displays the student name with a present/absent icon and an "ABSENT" badge
/// when the student is marked absent. Tapping the row toggles the status.
class AttendanceStudentRow extends StatelessWidget {
  final AttendanceStudent student;
  final bool isPresent;
  final VoidCallback onToggle;

  const AttendanceStudentRow({
    super.key,
    required this.student,
    required this.isPresent,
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
            if (!isPresent) _AbsentBadge(),
          ],
        ),
      ),
    );
  }
}

class _AbsentBadge extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: Colors.red.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: const Text(
        'ABSENT',
        style: TextStyle(
          color: Colors.red,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
