import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_client.dart';
import '../../../core/responsive/responsive_builder.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import 'attendance_class_card.dart';
import 'attendance_master_detail_view.dart';
import 'attendance_models.dart';

/// Today's classes from GET /classes (scoped to teacher's tenant).
final attendanceClassesProvider =
    FutureProvider.autoDispose<List<AttendanceClassItem>>((ref) async {
  final api = ref.read(apiClientProvider);
  final response = await api.get<dynamic>('/classes');
  final data = response.data;
  final list = data is List
      ? data
      : (data is Map && data['data'] is List ? data['data'] as List : <dynamic>[]);
  return list.map((c) {
    final m = c as Map<String, dynamic>;
    return AttendanceClassItem(
      id: m['id'] as String? ?? '',
      name: m['name'] as String? ?? 'Class',
      subject: m['code'] as String? ?? '',
      students: (m['capacity'] as num?)?.toInt() ?? 0,
      time: '',
      marked: false,
    );
  }).toList();
});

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

    return classesAsync.when(
      loading: () => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      ),
      error: (e, _) => _buildErrorScaffold(),
      data: (classes) => ResponsiveBuilder(
        mobile: (_) => _MobileAttendanceView(
          classes: classes,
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
        ),
        desktop: (_) => AttendanceMasterDetailView(
          classes: classes,
          selectedClass: _selectedClass,
          onClassSelected: (cls) => setState(() => _selectedClass = cls),
          extended: true,
        ),
      ),
    );
  }

  Widget _buildErrorScaffold() {
    return Scaffold(
      appBar: AppBar(title: const Text('Attendance')),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.red),
            const SizedBox(height: 16),
            const Text('Failed to load classes'),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: () => ref.invalidate(attendanceClassesProvider),
              child: const Text('Retry'),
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

  const _MobileAttendanceView({
    required this.classes,
    required this.onClassTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Attendance'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: AttendanceClassList(
        classes: classes,
        selectedId: null,
        onTap: onClassTap,
        dateHeader: Text(
          'Today — ${formatAttendanceDate(DateTime.now())}',
          style: theme.textTheme.titleMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
      ),
    );
  }
}
