import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';

import '../../../shared/widgets/sync_status_indicator.dart';
import 'attendance_class_card.dart';
import 'attendance_detail_panels.dart';
import 'attendance_models.dart';

/// Master-detail attendance layout for tablet and desktop.
///
/// Shows the class list on the left and the attendance marking panel (or an
/// empty / already-marked state) on the right.
class AttendanceMasterDetailView extends StatelessWidget {
  final List<AttendanceClassItem> classes;
  final AttendanceClassItem? selectedClass;
  final ValueChanged<AttendanceClassItem> onClassSelected;

  /// When true, uses wider master pane and larger text for full desktop.
  final bool extended;
  final DateTime? date;

  const AttendanceMasterDetailView({
    super.key,
    required this.classes,
    required this.selectedClass,
    required this.onClassSelected,
    required this.extended,
    this.date,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.attendance),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: Row(
        children: [
          SizedBox(
            width: extended ? 320 : 280,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: Text(
                    context.l10n.todayDate(
                      MaterialLocalizations.of(context).formatMediumDate(
                        date ?? DateTime.now(),
                      ),
                    ),
                    style: theme.textTheme.titleSmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
                Expanded(
                  child: AttendanceClassList(
                    classes: classes,
                    selectedId: selectedClass?.id,
                    onTap: onClassSelected,
                    dateHeader: null,
                  ),
                ),
              ],
            ),
          ),
          const VerticalDivider(width: 1, thickness: 1),
          Expanded(child: _buildDetailPane()),
        ],
      ),
    );
  }

  Widget _buildDetailPane() {
    if (selectedClass == null) {
      return const AttendanceEmptyDetail();
    }
    if (selectedClass!.marked) {
      return AttendanceAlreadyMarkedPanel(className: selectedClass!.name);
    }
    return MarkAttendancePanel(
      classId: selectedClass!.id,
      className: selectedClass!.name,
      studentCount: selectedClass!.students,
    );
  }
}
