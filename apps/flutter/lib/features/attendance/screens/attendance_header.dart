import 'package:flutter/material.dart';

import 'attendance_models.dart';
import 'attendance_summary_chip.dart';

/// Header bar showing the class name, today's date, and present/absent chips.
class AttendanceHeader extends StatelessWidget {
  final String className;
  final int presentCount;
  final int absentCount;
  final bool useAllPresentLabel;

  const AttendanceHeader({
    super.key,
    required this.className,
    required this.presentCount,
    required this.absentCount,
    this.useAllPresentLabel = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      color: theme.colorScheme.surfaceContainerLow,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  className,
                  style: theme.textTheme.titleMedium
                      ?.copyWith(fontWeight: FontWeight.w600),
                ),
                Text(
                  formatAttendanceDate(DateTime.now()),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          AttendanceSummaryChip(
            label: useAllPresentLabel ? 'All Present' : 'Present',
            count: presentCount,
            color: Colors.green,
            isActive: absentCount == 0,
          ),
          const SizedBox(width: 8),
          AttendanceSummaryChip(
            label: 'Absent',
            count: absentCount,
            color: Colors.red,
            isActive: absentCount > 0,
          ),
        ],
      ),
    );
  }
}

/// Search bar for filtering the student attendance list.
class AttendanceSearchBar extends StatelessWidget {
  final ValueChanged<String> onChanged;

  const AttendanceSearchBar({super.key, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(12),
      child: TextField(
        onChanged: onChanged,
        decoration: InputDecoration(
          hintText: 'Search students...',
          prefixIcon: const Icon(Icons.search),
          isDense: true,
          contentPadding: const EdgeInsets.symmetric(vertical: 8),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
        ),
      ),
    );
  }
}
