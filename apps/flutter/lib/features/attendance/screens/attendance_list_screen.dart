import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/responsive/responsive_builder.dart';
import '../../../core/time/tenant_clock_provider.dart';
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

    return classesAsync.when(
      loading: () =>
          const Scaffold(body: Center(child: CircularProgressIndicator())),
      error: (e, _) => _buildErrorScaffold(),
      data: (classes) => ResponsiveBuilder(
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
      ),
    );
  }

  Widget _buildErrorScaffold() {
    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.attendance)),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.error_outline,
              size: 48,
              color: Theme.of(context).colorScheme.error,
            ),
            const SizedBox(height: 16),
            Text(context.l10n.failedLoadClasses),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: () => ref.invalidate(attendanceClassesProvider),
              child: Text(context.l10n.retry),
            ),
          ],
        ),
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
