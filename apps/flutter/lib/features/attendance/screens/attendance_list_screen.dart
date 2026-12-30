import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/responsive/responsive_builder.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../core/view_state/view_state.dart';
import '../../../core/view_state/view_state_from_failure.dart';
import '../../../core/view_state/view_state_view.dart';
import '../../../l10n/l10n_context.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../providers/attendance_classes_provider.dart';
import 'attendance_class_card.dart';
import 'attendance_master_detail_view.dart';
import 'attendance_models.dart';

export '../providers/attendance_classes_provider.dart'
    show attendanceClassesProvider;

/// Attendance list -- shows teacher's classes for today.
/// Per UX_SPEC.md Section 3.1: "All present by default, tap absentees"
///
/// Layout:
/// - Mobile  : full-screen class list -> navigate to MarkAttendanceScreen
/// - Desktop : master-detail side by side
class AttendanceListScreen extends ConsumerStatefulWidget {
  const AttendanceListScreen({super.key});

  @override
  ConsumerState<AttendanceListScreen> createState() =>
      _AttendanceListScreenState();
}

class _AttendanceListScreenState extends ConsumerState<AttendanceListScreen> {
  AttendanceClassItem? _selectedClass;

  @override
  Widget build(BuildContext context) {
    final classesAsync = ref.watch(attendanceClassesProvider);
    final tenantNow = ref.watch(tenantClockProvider).now;

    final state = viewStateFromAsync<List<AttendanceClassItem>>(
      classesAsync,
      scope: '',
      // An empty class list is a complete answer rendered by the list itself
      // (its own empty state), so the screen still mounts the layout.
      isEmpty: (_) => false,
      emptyCause: '',
    );

    if (state case Current(:final data)) {
      return _buildLayout(context, data, tenantNow);
    }
    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.attendance)),
      body: ViewStateView<List<AttendanceClassItem>>(
        state: state,
        errorText: context.l10n.failedLoadClasses,
        retryLabel: context.l10n.retry,
        actions: ViewStateActions(
          onRetry: () => ref.invalidate(attendanceClassesProvider),
        ),
        builder: (context, classes) =>
            _buildLayout(context, classes, tenantNow),
      ),
    );
  }

  Widget _buildLayout(
    BuildContext context,
    List<AttendanceClassItem> classes,
    DateTime tenantNow,
  ) {
    return ResponsiveBuilder(
      mobile: (_) => _MobileAttendanceView(
        classes: classes,
        date: tenantNow,
        onClassTap: (cls) => context.push(
          '/attendance/mark',
          extra: {
            'classId': cls.id,
            'className': cls.name,
            'studentCount': cls.students,
          },
        ),
      ),
      tablet: (_) => AttendanceMasterDetailView(
        classes: classes,
        selectedClass: _selectedClass,
        onClassSelected: (cls) => setState(() => _selectedClass = cls),
        extended: false,
        date: tenantNow,
      ),
      desktop: (_) => AttendanceMasterDetailView(
        classes: classes,
        selectedClass: _selectedClass,
        onClassSelected: (cls) => setState(() => _selectedClass = cls),
        extended: true,
        date: tenantNow,
      ),
    );
  }
}

// -- Mobile view ------------------------------------------------------------

class _MobileAttendanceView extends StatelessWidget {
  final List<AttendanceClassItem> classes;
  final ValueChanged<AttendanceClassItem> onClassTap;
  final DateTime date;

  const _MobileAttendanceView({
    required this.classes,
    required this.onClassTap,
    required this.date,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.attendance),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: AttendanceClassList(
        classes: classes,
        selectedId: null,
        onTap: onClassTap,
        dateHeader: Text(
          context.l10n.todayDate(
            MaterialLocalizations.of(context).formatMediumDate(date),
          ),
          style: theme.textTheme.titleMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}
