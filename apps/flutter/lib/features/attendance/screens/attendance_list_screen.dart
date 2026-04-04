import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../../../core/responsive/responsive_builder.dart';

/// Today's classes from GET /classes (scoped to teacher's tenant)
final attendanceClassesProvider = FutureProvider.autoDispose<List<_ClassItem>>((ref) async {
  final api = ref.read(apiClientProvider);
  final response = await api.get<dynamic>('/classes');
  final data = response.data;
  final list = data is List ? data : (data is Map && data['data'] is List ? data['data'] as List : []);
  return list.map((c) {
    final m = c as Map<String, dynamic>;
    return _ClassItem(
      id: m['id'] as String? ?? '',
      name: m['name'] as String? ?? 'Class',
      subject: m['code'] as String? ?? '',
      students: (m['capacity'] as num?)?.toInt() ?? 0,
      time: '',
      marked: false,
    );
  }).toList();
});

/// Attendance list — shows teacher's classes for today.
/// Per UX_SPEC.md Section 3.1: "All present by default, tap absentees"
///
/// Layout:
/// - Mobile  : full-screen class list → navigate to MarkAttendanceScreen
/// - Desktop : master-detail side by side (class list left, mark attendance right)
class AttendanceListScreen extends ConsumerStatefulWidget {
  const AttendanceListScreen({super.key});

  @override
  ConsumerState<AttendanceListScreen> createState() =>
      _AttendanceListScreenState();
}

class _AttendanceListScreenState extends ConsumerState<AttendanceListScreen> {
  /// Selected class for master-detail on tablet/desktop; null on mobile.
  _ClassItem? _selectedClass;

  @override
  Widget build(BuildContext context) {
    final classesAsync = ref.watch(attendanceClassesProvider);

    return classesAsync.when(
      loading: () => const Scaffold(body: Center(child: CircularProgressIndicator())),
      error: (e, _) => Scaffold(
        appBar: AppBar(title: const Text('Attendance')),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              const Text('Failed to load classes'),
              const SizedBox(height: 8),
              FilledButton(onPressed: () => ref.invalidate(attendanceClassesProvider), child: const Text('Retry')),
            ],
          ),
        ),
      ),
      data: (_classes) => ResponsiveBuilder(
      mobile: (_) => _MobileAttendanceView(
        classes: _classes,
        onClassTap: (cls) => context.push(
          '/attendance/mark',
          extra: {'classId': cls.id, 'className': cls.name, 'studentCount': cls.students},
        ),
      ),
      tablet: (_) => _MasterDetailAttendanceView(
        classes: _classes,
        selectedClass: _selectedClass,
        onClassSelected: (cls) => setState(() => _selectedClass = cls),
        extended: false,
      ),
      desktop: (_) => _MasterDetailAttendanceView(
        classes: _classes,
        selectedClass: _selectedClass,
        onClassSelected: (cls) => setState(() => _selectedClass = cls),
        extended: true,
      ),
    ),
    );
  }
}

// ── Mobile view ────────────────────────────────────────────────────────

class _MobileAttendanceView extends StatelessWidget {
  final List<_ClassItem> classes;
  final ValueChanged<_ClassItem> onClassTap;

  const _MobileAttendanceView({required this.classes, required this.onClassTap});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Attendance'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: _ClassList(
        classes: classes,
        selectedId: null,
        onTap: onClassTap,
        dateHeader: Text(
          'Today — ${_formatDate(DateTime.now())}',
          style: theme.textTheme.titleMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
      ),
    );
  }
}

// ── Master-detail view (tablet / desktop) ─────────────────────────────

class _MasterDetailAttendanceView extends StatelessWidget {
  final List<_ClassItem> classes;
  final _ClassItem? selectedClass;
  final ValueChanged<_ClassItem> onClassSelected;

  /// extended = true adds extra padding / larger text for full desktop layout.
  final bool extended;

  const _MasterDetailAttendanceView({
    required this.classes,
    required this.selectedClass,
    required this.onClassSelected,
    required this.extended,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Attendance'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: Row(
        children: [
          // Master: class list
          SizedBox(
            width: extended ? 320 : 280,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: Text(
                    'Today — ${_formatDate(DateTime.now())}',
                    style: theme.textTheme.titleSmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
                Expanded(
                  child: _ClassList(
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

          // Detail: mark attendance or empty state
          Expanded(
            child: selectedClass == null
                ? _EmptyDetail()
                : selectedClass!.marked
                    ? _AlreadyMarkedPanel(className: selectedClass!.name)
                    : MarkAttendancePanel(
                        classId: selectedClass!.id,
                        className: selectedClass!.name,
                        studentCount: selectedClass!.students,
                      ),
          ),
        ],
      ),
    );
  }
}

// ── Shared class list ──────────────────────────────────────────────────

class _ClassList extends StatelessWidget {
  final List<_ClassItem> classes;
  final String? selectedId;
  final ValueChanged<_ClassItem> onTap;
  final Widget? dateHeader;

  const _ClassList({
    required this.classes,
    required this.selectedId,
    required this.onTap,
    required this.dateHeader,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (dateHeader != null)
          Padding(
            padding: const EdgeInsets.all(16),
            child: dateHeader!,
          ),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: classes.length,
            itemBuilder: (context, index) {
              final cls = classes[index];
              return _ClassCard(
                classItem: cls,
                isSelected: cls.id == selectedId,
                onTap: cls.marked ? null : () => onTap(cls),
              );
            },
          ),
        ),
      ],
    );
  }
}

// ── Detail panels ──────────────────────────────────────────────────────

class _EmptyDetail extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.touch_app_outlined,
            size: 48,
            color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 12),
          Text(
            'Select a class to mark attendance',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

class _AlreadyMarkedPanel extends StatelessWidget {
  final String className;

  const _AlreadyMarkedPanel({required this.className});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.check_circle, size: 56, color: Colors.green),
          const SizedBox(height: 16),
          Text(
            className,
            style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          Text(
            'Attendance already marked',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Shared attendance marking body ─────────────────────────────────────

/// Shared stateful body containing all attendance-marking logic and UI.
///
/// Used by both [MarkAttendancePanel] (desktop detail pane, no Scaffold) and
/// [MarkAttendanceScreen] (mobile full-screen, wrapped in a Scaffold).
///
/// [onSaved] is called after a successful save. On mobile this pops the route;
/// on desktop the panel can leave it as a no-op.
class _AttendanceMarkingBody extends ConsumerStatefulWidget {
  final String classId;
  final String className;
  final int studentCount;

  /// Called after attendance is saved successfully. Receives the present/absent
  /// counts so callers can react (e.g. pop the route or refresh the list).
  final void Function(int present, int absent)? onSaved;

  /// When true, wraps the save button area in a [SafeArea] (needed for mobile
  /// where the bottom bar sits above the home indicator).
  final bool useSafeArea;

  /// When true, shows present-chip label as "All Present"; when false "Present".
  final bool useAllPresentLabel;

  const _AttendanceMarkingBody({
    required this.classId,
    required this.className,
    required this.studentCount,
    this.onSaved,
    this.useSafeArea = false,
    this.useAllPresentLabel = false,
  });

  @override
  ConsumerState<_AttendanceMarkingBody> createState() =>
      _AttendanceMarkingBodyState();
}

class _AttendanceMarkingBodyState
    extends ConsumerState<_AttendanceMarkingBody> {
  Map<String, bool> _attendance = {};
  bool _isSaving = false;
  bool _isLoadingStudents = true;
  String? _loadError;
  String _searchQuery = '';
  List<_Student> _students = [];

  @override
  void initState() {
    super.initState();
    _loadStudents();
  }

  Future<void> _loadStudents() async {
    try {
      final api = ref.read(apiClientProvider);
      final response = await api.get<dynamic>('/enrollments/class/${widget.classId}');
      final data = response.data;
      // Backend returns an array of enrollment objects with nested `students`
      final list = data is List ? data : <dynamic>[];
      _students = list.map((e) {
        final m = e as Map<String, dynamic>;
        final s = m['students'] as Map<String, dynamic>? ?? {};
        return _Student(
          id: s['id']?.toString() ?? m['student_id']?.toString() ?? '',
          name: '${s['first_name'] ?? ''} ${s['last_name'] ?? ''}'.trim(),
          admissionNumber: s['admission_number']?.toString() ?? '',
        );
      }).toList();
      _attendance = {for (final s in _students) s.id: true};
      if (mounted) setState(() => _isLoadingStudents = false);
    } catch (e) {
      debugPrint('[Attendance] Failed to load students: $e');
      if (mounted) setState(() { _isLoadingStudents = false; _loadError = e.toString(); });
    }
  }

  int get _presentCount => _attendance.values.where((v) => v).length;
  int get _absentCount => _attendance.values.where((v) => !v).length;

  List<_Student> get _filteredStudents {
    if (_searchQuery.isEmpty) return _students;
    final q = _searchQuery.toLowerCase();
    return _students
        .where((s) =>
            s.name.toLowerCase().contains(q) ||
            s.admissionNumber.toLowerCase().contains(q))
        .toList();
  }

  Future<void> _save() async {
    setState(() => _isSaving = true);

    final dateStr = DateTime.now().toIso8601String().split('T')[0];
    final presentIds = _students
        .where((s) => _attendance[s.id] == true)
        .map((s) => s.id)
        .toList();
    final absentIds = _students
        .where((s) => _attendance[s.id] != true)
        .map((s) => s.id)
        .toList();

    // Backend BulkMarkAttendanceDto expects: { classId, date, studentIds, status }
    final presentPayload = {
      'classId': widget.classId,
      'date': dateStr,
      'studentIds': presentIds,
      'status': 'present',
    };
    final absentPayload = {
      'classId': widget.classId,
      'date': dateStr,
      'studentIds': absentIds,
      'status': 'absent',
    };

    try {
      final api = ref.read(apiClientProvider);
      final isOnline = ref.read(isOnlineProvider);

      if (isOnline) {
        if (presentIds.isNotEmpty) {
          await api.post<dynamic>('/attendance/records/bulk', data: presentPayload);
        }
        if (absentIds.isNotEmpty) {
          await api.post<dynamic>('/attendance/records/bulk', data: absentPayload);
        }
      } else {
        // Queue both payloads for offline sync
        if (presentIds.isNotEmpty) await _queueOffline(presentPayload);
        if (absentIds.isNotEmpty) await _queueOffline(absentPayload);
      }

      if (mounted) {
        final offlineLabel = isOnline ? '' : ' (offline — will sync when connected)';
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
                'Attendance saved — $_presentCount present, $_absentCount absent$offlineLabel'),
            action: SnackBarAction(label: 'Undo', onPressed: () {}),
            duration: const Duration(seconds: 5),
            backgroundColor: isOnline ? null : Colors.orange.shade700,
          ),
        );
        widget.onSaved?.call(_presentCount, _absentCount);
      }
    } catch (e) {
      // Online save failed — fall through to offline queue
      try {
        if (presentIds.isNotEmpty) await _queueOffline(presentPayload);
        if (absentIds.isNotEmpty) await _queueOffline(absentPayload);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: const Text('Saved offline — will sync when connected'),
              backgroundColor: Colors.orange.shade700,
            ),
          );
          widget.onSaved?.call(_presentCount, _absentCount);
        }
      } catch (_) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Failed to save attendance: $e')),
          );
        }
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _queueOffline(Map<String, dynamic> payload) async {
    final syncQueue = ref.read(syncQueueProvider);
    final tenantId = ref.read(authProvider).tenantId ?? '';
    await syncQueue.enqueue(SyncOperation(
      id: const Uuid().v4(),
      type: SyncOperationType.create,
      table: 'attendance_records',
      data: payload,
      tenantId: tenantId,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (_isLoadingStudents) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_loadError != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.red),
            const SizedBox(height: 16),
            const Text('Failed to load students'),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: () {
                setState(() { _isLoadingStudents = true; _loadError = null; });
                _loadStudents();
              },
              child: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    final filtered = _filteredStudents;

    final saveBar = Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            '$_presentCount Present · $_absentCount Absent',
            style: theme.textTheme.bodySmall
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: _isSaving ? null : _save,
            style: FilledButton.styleFrom(
                minimumSize: const Size(double.infinity, 48)),
            child: _isSaving
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                        strokeWidth: 2, color: Colors.white))
                : const Text('Save Attendance',
                    style: TextStyle(fontSize: 16)),
          ),
        ],
      ),
    );

    return Column(
      children: [
        // Header: class name + date + summary chips
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          color: theme.colorScheme.surfaceContainerLow,
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(widget.className,
                        style: theme.textTheme.titleMedium
                            ?.copyWith(fontWeight: FontWeight.w600)),
                    Text(
                      _formatDate(DateTime.now()),
                      style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              _SummaryChip(
                  label: widget.useAllPresentLabel ? 'All Present' : 'Present',
                  count: _presentCount,
                  color: Colors.green,
                  isActive: _absentCount == 0),
              const SizedBox(width: 8),
              _SummaryChip(
                  label: 'Absent',
                  count: _absentCount,
                  color: Colors.red,
                  isActive: _absentCount > 0),
            ],
          ),
        ),

        // Search bar
        Padding(
          padding: const EdgeInsets.all(12),
          child: TextField(
            onChanged: (v) => setState(() => _searchQuery = v),
            decoration: InputDecoration(
              hintText: 'Search students...',
              prefixIcon: const Icon(Icons.search),
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(vertical: 8),
              border:
                  OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
            ),
          ),
        ),

        // Student list
        Expanded(
          child: ListView.builder(
            itemCount: filtered.length,
            itemBuilder: (context, index) {
              final student = filtered[index];
              final isPresent = _attendance[student.id] ?? true;
              return InkWell(
                onTap: () =>
                    setState(() => _attendance[student.id] = !isPresent),
                child: Container(
                  height: 56,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  decoration: BoxDecoration(
                    border: Border(
                        bottom: BorderSide(
                            color: theme.dividerColor, width: 0.5)),
                    color:
                        isPresent ? null : Colors.red.withValues(alpha: 0.05),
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
                            decoration:
                                isPresent ? null : TextDecoration.lineThrough,
                            color: isPresent ? null : Colors.red,
                          ),
                        ),
                      ),
                      if (!isPresent)
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: Colors.red.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: const Text('ABSENT',
                              style: TextStyle(
                                  color: Colors.red,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600)),
                        ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),

        // Save bar (optionally wrapped in SafeArea for mobile)
        Container(
          decoration: BoxDecoration(
            color: theme.colorScheme.surface,
            border: Border(
              top: BorderSide(
                  color: theme.colorScheme.outlineVariant, width: 1),
            ),
          ),
          child: widget.useSafeArea ? SafeArea(child: saveBar) : saveBar,
        ),
      ],
    );
  }
}

// ── Inline mark-attendance panel (desktop detail pane) ─────────────────

/// Inline version of MarkAttendanceScreen for use in the desktop detail panel.
/// Renders [_AttendanceMarkingBody] directly without a Scaffold.
class MarkAttendancePanel extends ConsumerWidget {
  final String classId;
  final String className;
  final int studentCount;

  const MarkAttendancePanel({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return _AttendanceMarkingBody(
      classId: classId,
      className: className,
      studentCount: studentCount,
      useSafeArea: false,
      useAllPresentLabel: false,
      // No onSaved callback — panel stays visible after save.
    );
  }
}

// ── Mobile full-screen mark attendance ─────────────────────────────────

/// Full-screen mark attendance screen used only on mobile (pushed via Navigator).
class MarkAttendanceScreen extends ConsumerWidget {
  final String classId;
  final String className;
  final int studentCount;

  const MarkAttendanceScreen({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(className, style: const TextStyle(fontSize: 16)),
            Text(
              _formatDate(DateTime.now()),
              style: TextStyle(
                  fontSize: 12,
                  color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
          ],
        ),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: _AttendanceMarkingBody(
        classId: classId,
        className: className,
        studentCount: studentCount,
        useSafeArea: true,
        useAllPresentLabel: true,
        onSaved: (a, b) {
          if (context.mounted) Navigator.pop(context);
        },
      ),
    );
  }
}

// ── Shared data models ─────────────────────────────────────────────────

class _ClassItem {
  final String id;
  final String name;
  final String subject;
  final int students;
  final String time;
  final bool marked;

  const _ClassItem({
    required this.id,
    required this.name,
    required this.subject,
    required this.students,
    required this.time,
    required this.marked,
  });
}

class _Student {
  final String id;
  final String name;
  final String admissionNumber;
  const _Student(
      {required this.id,
      required this.name,
      required this.admissionNumber});
}

// ── Shared widgets ─────────────────────────────────────────────────────

class _ClassCard extends StatelessWidget {
  final _ClassItem classItem;
  final bool isSelected;
  final VoidCallback? onTap;

  const _ClassCard({
    required this.classItem,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: isSelected ? theme.colorScheme.primaryContainer : null,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: classItem.marked
                      ? Colors.green.withValues(alpha: 0.1)
                      : theme.colorScheme.primaryContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  classItem.marked ? Icons.check_circle : Icons.checklist,
                  color: classItem.marked
                      ? Colors.green
                      : theme.colorScheme.primary,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(classItem.name,
                        style: theme.textTheme.titleMedium
                            ?.copyWith(fontWeight: FontWeight.w600)),
                    const SizedBox(height: 4),
                    Text(
                      '${classItem.subject} · ${classItem.students} students · ${classItem.time}',
                      style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              if (classItem.marked)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.green.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: const Text('Done',
                      style: TextStyle(
                          color: Colors.green,
                          fontSize: 12,
                          fontWeight: FontWeight.w600)),
                )
              else
                Icon(Icons.chevron_right,
                    color: theme.colorScheme.onSurfaceVariant),
            ],
          ),
        ),
      ),
    );
  }
}

class _SummaryChip extends StatelessWidget {
  final String label;
  final int count;
  final Color color;
  final bool isActive;

  const _SummaryChip({
    required this.label,
    required this.count,
    required this.color,
    required this.isActive,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: isActive
            ? color.withValues(alpha: 0.1)
            : Colors.grey.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
            color: isActive ? color : Colors.grey.shade300),
      ),
      child: Text(
        '$label $count',
        style: TextStyle(
          color: isActive ? color : Colors.grey,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

String _formatDate(DateTime date) {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  return '${months[date.month - 1]} ${date.day}, ${date.year}';
}
