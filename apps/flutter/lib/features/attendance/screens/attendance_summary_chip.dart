import 'package:flutter/material.dart';

/// A small chip displaying a label and count (e.g. "Present 25").
///
/// When [isActive] is true the chip uses the supplied [color]; otherwise it
/// renders in grey to indicate an inactive / zero state.
class AttendanceSummaryChip extends StatelessWidget {
  final String label;
  final int count;
  final Color color;
  final bool isActive;

  const AttendanceSummaryChip({
    super.key,
    required this.label,
    required this.count,
    required this.color,
    required this.isActive,
  });

  @override
  Widget build(BuildContext context) {
    final effectiveColor = isActive ? color : Colors.grey;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: isActive
            ? color.withValues(alpha: 0.1)
            : Colors.grey.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isActive ? color : Colors.grey.shade300,
        ),
      ),
      child: Text(
        '$label $count',
        style: TextStyle(
          color: effectiveColor,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
