import 'package:flutter/material.dart';

import '../../../l10n/l10n_context.dart';

import 'attendance_models.dart';
import 'attendance_summary_chip.dart';

/// Header bar showing the class name, today's date, and present/absent chips.
class AttendanceHeader extends StatelessWidget {
  final String className;
  final int presentCount;
  final int absentCount;
  final bool useAllPresentLabel;
  final DateTime? date;

  const AttendanceHeader({
    super.key,
    required this.className,
    required this.presentCount,
    required this.absentCount,
    this.useAllPresentLabel = false,
    this.date,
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
                  formatAttendanceDate(
                    date ?? DateTime.now(),
                    Localizations.localeOf(context),
                  ),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          AttendanceSummaryChip(
            label: useAllPresentLabel
                ? context.l10n.allPresent
                : context.l10n.present,
            count: presentCount,
            color: Colors.green,
            isActive: absentCount == 0,
          ),
          const SizedBox(width: 8),
          AttendanceSummaryChip(
            label: context.l10n.absent,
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
          hintText: context.l10n.searchStudents,
          prefixIcon: const Icon(Icons.search),
          isDense: true,
          contentPadding: const EdgeInsets.symmetric(vertical: 8),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
        ),
      ),
    );
  }
}
