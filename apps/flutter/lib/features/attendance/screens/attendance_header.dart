import 'package:material_ui/material_ui.dart';

import '../../../core/ux/motion_and_targets.dart';
import '../../../core/ux/semantic_status_tokens.dart';
import '../../../l10n/l10n_context.dart';
import 'attendance_models.dart';
import 'attendance_student_row.dart' show attendanceNotMarkedLabel;
import 'attendance_summary_chip.dart';

/// Header showing the class name, the loaded day and present/absent counts.
///
/// Feature 40 FR-002: the count chips sit in a [Wrap] under the title, so at
/// 200 percent text scale on a 360 dp phone they flow onto a new line
/// instead of overflowing; padding is directional so the header mirrors in
/// right-to-left. FR-018: the chips are semantic status badges (icon plus
/// text from theme tokens). The counts are a live region so a screen reader
/// hears the change after each toggle.
class AttendanceHeader extends StatelessWidget {
  final String className;
  final int presentCount;
  final int absentCount;

  /// Learners with no deliberate mark yet, shown separately (FR-002).
  final int unmarkedCount;
  final DateTime? date;

  const AttendanceHeader({
    super.key,
    required this.className,
    required this.presentCount,
    required this.absentCount,
    this.unmarkedCount = 0,
    this.date,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 16,
        vertical: 12,
      ),
      color: theme.colorScheme.surfaceContainerLow,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Semantics(
            header: true,
            child: Text(
              className,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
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
          const SizedBox(height: 8),
          Semantics(
            liveRegion: true,
            container: true,
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                AttendanceSummaryChip(
                  // FR-012: no "all present" label; present is always a count.
                  label: context.l10n.present,
                  count: presentCount,
                  status: SemanticStatus.success,
                  isActive: absentCount == 0 && unmarkedCount == 0,
                ),
                AttendanceSummaryChip(
                  label: context.l10n.absent,
                  count: absentCount,
                  status: SemanticStatus.error,
                  isActive: absentCount > 0,
                ),
                AttendanceSummaryChip(
                  label: attendanceNotMarkedLabel,
                  count: unmarkedCount,
                  status: SemanticStatus.neutral,
                  isActive: unmarkedCount > 0,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Search field for filtering the learner list by name or admission number.
///
/// At least 48 dp tall (FR-002); the field is not dense, so it grows with
/// text scale instead of clipping the query.
///
/// The [controller] is owned by the parent so the query survives this widget
/// being disposed when the register scrolls it out of the list.
class AttendanceSearchBar extends StatelessWidget {
  final TextEditingController controller;
  final ValueChanged<String> onChanged;

  const AttendanceSearchBar({
    super.key,
    required this.controller,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsetsDirectional.all(12),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: kMinTapTarget),
        child: TextField(
          controller: controller,
          onChanged: onChanged,
          decoration: InputDecoration(
            hintText: context.l10n.searchStudents,
            prefixIcon: const Icon(Icons.search),
            suffixIcon: ListenableBuilder(
              listenable: controller,
              builder: (_, __) => controller.text.isEmpty
                  ? const SizedBox.shrink()
                  : IconButton(
                      tooltip: 'Clear search',
                      icon: const Icon(Icons.clear),
                      onPressed: () {
                        controller.clear();
                        onChanged('');
                      },
                    ),
            ),
            constraints: const BoxConstraints(minHeight: kMinTapTarget),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
          ),
        ),
      ),
    );
  }
}
