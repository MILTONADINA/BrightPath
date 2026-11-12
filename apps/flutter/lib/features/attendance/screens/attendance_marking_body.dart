import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/sync_conflict_refresh.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../l10n/l10n_context.dart';
import '../data/attendance_roster_loader.dart';
import 'attendance_base_version.dart';
import 'attendance_filter.dart';
import 'attendance_header.dart';
import 'attendance_marks.dart';
import 'attendance_models.dart';
import 'attendance_save_bar.dart';
import 'attendance_save_service.dart';
import 'attendance_student_row.dart';

part 'attendance_marking_conflict_refresh.dart';
part 'attendance_marking_loader.dart';

/// Shared stateful body containing all attendance-marking UI.
///
/// Used by both the desktop detail pane and the mobile full-screen route.
class AttendanceMarkingBody extends ConsumerStatefulWidget {
  final String classId;
  final String className;
  final int studentCount;
  final void Function(int present, int absent)? onSaved;
  final bool useSafeArea;

  const AttendanceMarkingBody({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
    this.onSaved,
    this.useSafeArea = false,
  });

  @override
  ConsumerState<AttendanceMarkingBody> createState() =>
      _AttendanceMarkingBodyState();
}

class _AttendanceMarkingBodyState extends ConsumerState<AttendanceMarkingBody> {
  Map<String, String> _attendance = {};
  bool _isSaving = false;
  bool _isLoadingStudents = true;
  String? _loadError;
  String _searchQuery = '';
  List<AttendanceStudent> _students = [];
  String? _loadedCalendarDay;
  late final SyncConflictRefreshRegistry _conflictRefreshRegistry;

  /// Server version of today's record, used for stale-write detection.
  String? _baseUpdatedAt;

  @override
  void initState() {
    super.initState();
    _conflictRefreshRegistry = ref.read(syncConflictRefreshRegistryProvider)
      ..register(
        owner: this,
        tables: const {'attendance_records'},
        callback: _refreshAcceptedConflict,
      );
    _loadStudents();
  }

  @override
  void dispose() {
    _conflictRefreshRegistry.unregister(this);
    super.dispose();
  }

  int get _presentCount =>
      _attendance.values.where((v) => v == 'present').length;
  int get _absentCount => _attendance.values.where((v) => v == 'absent').length;
  int get _unmarkedCount => attendanceUnmarkedCount(_students, _attendance);

  List<AttendanceStudent> get _filteredStudents =>
      filterAttendanceStudents(_students, _searchQuery);

  Future<void> _save() async {
    final loadedCalendarDay = _loadedCalendarDay;
    if (loadedCalendarDay == null) return;
    // FR-012: saving stays blocked until every learner is marked deliberately.
    if (_unmarkedCount > 0) return;
    setState(() => _isSaving = true);
    try {
      // Bind the saver to the day whose snapshot populated this editor. A
      // fresh clock read here can cross midnight and write day D's roster to
      // D+1, so absence of a loaded day refuses the save (INV-TIME-003).
      final service = AttendanceSaveService(
        ref,
        loadedCalendarDay: loadedCalendarDay,
      );
      final result = await service.save(
        classId: widget.classId,
        students: _students,
        attendance: _attendance,
        baseUpdatedAt: _baseUpdatedAt,
      );
      if (mounted) {
        showAttendanceSaveSnackBar(
          context,
          result: result,
          presentCount: _presentCount,
          absentCount: _absentCount,
        );
        if (result.success) {
          widget.onSaved?.call(_presentCount, _absentCount);
        }
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoadingStudents) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadError != null) return _buildErrorState();
    final filtered = _filteredStudents;

    return Column(
      children: [
        AttendanceHeader(
          className: widget.className,
          presentCount: _presentCount,
          absentCount: _absentCount,
          unmarkedCount: _unmarkedCount,
          date: DateTime.parse(_loadedCalendarDay!),
        ),
        AttendanceSearchBar(
          onChanged: (v) => setState(() => _searchQuery = v),
        ),
        Expanded(
          child: ListView.builder(
            itemCount: filtered.length,
            itemBuilder: (_, i) {
              final s = filtered[i];
              final status = _attendance[s.id];
              return AttendanceStudentRow(
                student: s,
                isPresent: status == 'present',
                status: status,
                onToggle: () => setState(
                  () => _attendance[s.id] = nextDeliberateMark(status),
                ),
              );
            },
          ),
        ),
        AttendanceSaveBar(
          presentCount: _presentCount,
          absentCount: _absentCount,
          unmarkedCount: _unmarkedCount,
          isSaving: _isSaving,
          onSave: _save,
          useSafeArea: widget.useSafeArea,
        ),
      ],
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.error_outline, size: 48, color: Colors.red),
          const SizedBox(height: 16),
          Text(context.l10n.failedLoadStudents),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () {
              setState(() {
                _isLoadingStudents = true;
                _loadError = null;
              });
              _loadStudents();
            },
            child: Text(context.l10n.retry),
          ),
        ],
      ),
    );
  }
}
