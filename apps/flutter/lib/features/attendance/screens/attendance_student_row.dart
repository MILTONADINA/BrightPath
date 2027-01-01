import 'package:material_ui/material_ui.dart';

import '../../../core/ux/bidi_identifier.dart';
import '../../../core/ux/person_name_display.dart';
import '../../../core/ux/semantic_status_badge.dart';
import 'attendance_models.dart';
import 'attendance_status_display.dart';

export 'attendance_status_display.dart'
    show attendanceUnmarked, attendanceNotMarkedLabel, attendanceStatusLabel;

/// A single row in the learner attendance list (feature 01 FR-002; Feature 40
/// FR-002, FR-018, US-40.3).
///
/// Shows one choice per enabled status. Nothing is marked by a tap on the row,
/// scrolling, focus or a gesture: only selecting a status chip marks, and the
/// clear button reverts the learner to unmarked before commit.
///
/// - The learner name renders through [PersonNameText], so a single-part
///   name shows unchanged and the full name stays the accessible name.
/// - The admission number is a Latin identifier isolated with
///   [sanitizeIdentifier]/[isolatedInline] so it keeps its order in RTL.
/// - The current status is a [SemanticStatusBadge] (icon plus text from theme
///   tokens), never colour alone.
/// - The row is at least 56 dp tall and grows with text scale.
class AttendanceStudentRow extends StatelessWidget {
  final AttendanceStudent student;
  final String status;
  final List<String> enabledStatuses;
  final ValueChanged<String> onStatusSelected;

  /// A kept register that may not be changed shows its mark only.
  final bool readOnly;

  const AttendanceStudentRow({
    super.key,
    required this.student,
    required this.status,
    required this.enabledStatuses,
    required this.onStatusSelected,
    this.readOnly = false,
  });

  /// Gloves-friendly row height (Screen Requirements: Native); above the
  /// 48 dp `kMinTapTarget` floor.
  static const double minRowHeight = 56;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final marked = status != attendanceUnmarked;
    final current = attendanceStatusLabel(context, status);
    final semantic = attendanceSemanticStatus(status);
    final admission = sanitizeIdentifier(student.admissionNumber);
    return Container(
      constraints: const BoxConstraints(minHeight: minRowHeight),
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 16,
        vertical: 8,
      ),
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
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      PersonNameText(
                        student.name,
                        style: theme.textTheme.bodyLarge?.copyWith(
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      if (admission.isNotEmpty)
                        Text(
                          isolatedInline(admission),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              SemanticStatusBadge(status: semantic, label: current),
              if (marked && !readOnly)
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
              for (final option in readOnly ? const <String>[] : enabledStatuses)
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
