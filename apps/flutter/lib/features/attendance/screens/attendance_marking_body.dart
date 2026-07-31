import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../data/attendance_roster_loader.dart';
import 'attendance_filter.dart';
import 'attendance_header.dart';
import 'attendance_models.dart';
import 'attendance_save_bar.dart';
import 'attendance_save_service.dart';
import 'attendance_student_row.dart';

/// Shared stateful body containing all attendance-marking UI.
///
/// Used by both the desktop detail pane and the mobile full-screen route.
class AttendanceMarkingBody extends ConsumerStatefulWidget {
  final String classId;
  final String className;
  final int studentCount;
  final void Function(int present, int absent)? onSaved;
  final bool useSafeArea;
  final bool useAllPresentLabel;

  const AttendanceMarkingBody({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
    this.onSaved,
    this.useSafeArea = false,
    this.useAllPresentLabel = false,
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

  /// F-023: server `updated_at` of today's existing attendance record (if one
  /// exists), captured at load so an offline edit can carry a base version for
  /// 409 stale-write detection. Null when no record exists yet.
  String? _baseUpdatedAt;

  @override
  void initState() {
    super.initState();
    _loadStudents();
  }

  int get _presentCount =>
      _attendance.values.where((v) => v == 'present').length;
  int get _absentCount => _attendance.values.where((v) => v == 'absent').length;

  List<AttendanceStudent> get _filteredStudents =>
      filterAttendanceStudents(_students, _searchQuery);

  Future<void> _loadStudents() async {
    try {
      final result = await loadAttendanceRoster(
        api: ref.read(apiClientProvider),
        dao: ref.read(studentsDaoProvider),
        attendanceDao: ref.read(attendanceDaoProvider),
        tenantId: ref.read(authProvider).tenantId,
        classId: widget.classId,
      );
      if (!mounted) return;
      setState(() {
        _students = result.students;
        _attendance = {
          for (final student in _students)
            student.id: result.studentStatuses[student.id] ?? 'present',
        };
        _baseUpdatedAt = result.baseUpdatedAt;
        _isLoadingStudents = false;
      });
    } catch (e) {
      debugPrint('[Attendance] Failed to load students: $e');
      if (mounted) {
        setState(() {
          _isLoadingStudents = false;
          _loadError = e.toString();
        });
      }
    }
  }

  Future<void> _save() async {
    setState(() => _isSaving = true);
    try {
      final service = AttendanceSaveService(ref);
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
          useAllPresentLabel: widget.useAllPresentLabel,
        ),
        AttendanceSearchBar(
          onChanged: (v) => setState(() => _searchQuery = v),
        ),
        Expanded(
          child: ListView.builder(
            itemCount: filtered.length,
            itemBuilder: (_, i) {
              final s = filtered[i];
              final status = _attendance[s.id] ?? 'present';
              return AttendanceStudentRow(
                student: s,
                isPresent: status == 'present',
                status: status,
                onToggle: () => setState(
                  () => _attendance[s.id] =
                      status == 'present' ? 'absent' : 'present',
                ),
              );
            },
          ),
        ),
        AttendanceSaveBar(
          presentCount: _presentCount,
          absentCount: _absentCount,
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
          const Text('Failed to load students'),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () {
              setState(() {
                _isLoadingStudents = true;
                _loadError = null;
              });
              _loadStudents();
            },
            child: const Text('Retry'),
          ),
        ],
      ),
    );
  }
}
