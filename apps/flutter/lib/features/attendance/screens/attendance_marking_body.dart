import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/sync_conflict_refresh.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../l10n/l10n_context.dart';
import '../data/attendance_configured_commit.dart';
import '../data/attendance_configured_roster.dart';
import '../data/attendance_roster_loader.dart';
import 'attendance_base_version.dart';
import 'attendance_filter.dart';
import 'attendance_header.dart';
import 'attendance_intent_register.dart';
import 'attendance_models.dart';
import 'attendance_online_save.dart';
import 'attendance_roster_conflict_banner.dart';
import 'attendance_save_bar.dart';
import 'attendance_save_service.dart';
import 'attendance_student_row.dart';

part 'attendance_marking_conflict_refresh.dart';
part 'attendance_marking_intent.dart';
part 'attendance_marking_loader.dart';
part 'attendance_marking_save.dart';

/// Shared stateful body containing all attendance-marking UI.
///
/// Used by both the desktop detail pane and the mobile full-screen route.
class AttendanceMarkingBody extends ConsumerStatefulWidget {
  final String classId;
  final String className;
  final int studentCount;
  final String? configuredSessionId;
  final void Function(int present, int absent)? onSaved;
  final bool useSafeArea;

  const AttendanceMarkingBody({
    super.key,
    required this.classId,
    required this.className,
    required this.studentCount,
    this.configuredSessionId,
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
  final _searchController = TextEditingController();
  List<AttendanceStudent> _students = [];
  String? _loadedCalendarDay;
  late final SyncConflictRefreshRegistry _conflictRefreshRegistry;
  late final AttendanceIntentRegister? _register;

  /// Server-issued roster with its roster and policy version (FR-002).
  ConfiguredAttendanceRoster? _configured;
  String? _configuredError;
  String? _intentId;
  String? _intentDigest;

  /// The kept local intent when the server roster changed (typed conflict).
  AttendanceCommitIntent? _conflict;

  @override
  void initState() {
    super.initState();
    _conflictRefreshRegistry = ref.read(syncConflictRefreshRegistryProvider)
      ..register(
        owner: this,
        tables: const {'attendance_records'},
        callback: _refreshAcceptedConflict,
      );
    _register = _createRegister();
    _loadStudents();
  }

  @override
  void dispose() {
    _conflictRefreshRegistry.unregister(this);
    _searchController.dispose();
    _register?.dispose();
    super.dispose();
  }

  int get _presentCount =>
      _attendance.values.where((v) => v == 'present').length;
  int get _absentCount => _attendance.values.where((v) => v == 'absent').length;
  int get _unmarkedCount => _students
      .where(
        (s) =>
            _attendance[s.id] == null ||
            _attendance[s.id] == attendanceUnmarked,
      )
      .length;

  List<AttendanceStudent> get _filteredStudents =>
      filterAttendanceStudents(_students, _searchQuery);

  @override
  Widget build(BuildContext context) {
    if (_isLoadingStudents) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadError != null) return _buildErrorState();
    final filtered = _filteredStudents;
    final register = _register;
    final locked = register?.locked ?? false;
    final ready =
        register != null ? !locked : _configured != null && _conflict == null;

    // Feature 40 FR-002: the summary, notices and search scroll with the
    // register so a 200 percent text scale never overflows; only the save bar
    // stays pinned within thumb reach.
    return Column(
      children: [
        Expanded(
          child: ListView.builder(
            itemCount: filtered.length + 1,
            itemBuilder: (_, i) {
              if (i == 0) return _buildTop();
              final s = filtered[i - 1];
              return AttendanceStudentRow(
                student: s,
                status: _attendance[s.id] ?? attendanceUnmarked,
                enabledStatuses: register != null
                    ? attendanceIntentStatuses
                    : _configured?.enabledStatuses ?? const [],
                readOnly: locked,
                onStatusSelected: (status) =>
                    setState(() => _attendance[s.id] = status),
              );
            },
          ),
        ),
        AttendanceSaveBar(
          presentCount: _presentCount,
          absentCount: _absentCount,
          unmarkedCount: _unmarkedCount,
          isSaving: _isSaving,
          // Blocked while any learner is unmarked or the roster is unusable.
          onSave: !ready || _unmarkedCount > 0
              ? null
              : register != null
                  ? () => _saveAsIntent(register)
                  : _save,
          useSafeArea: widget.useSafeArea,
        ),
      ],
    );
  }

  Widget _buildTop() {
    return Column(
      children: [
        AttendanceHeader(
          className: widget.className,
          presentCount: _presentCount,
          absentCount: _absentCount,
          unmarkedCount: _unmarkedCount,
          date: DateTime.parse(_loadedCalendarDay!),
        ),
        if (_configuredError != null)
          AttendanceConfiguredNotice(message: _configuredError!),
        if (_register?.notice case final notice?)
          AttendanceConfiguredNotice(
            key: const Key('attendance-intent-status'),
            message: notice,
          ),
        if (_conflict != null)
          AttendanceRosterConflictBanner(onReload: _reloadAfterConflict),
        AttendanceSearchBar(
          controller: _searchController,
          onChanged: (v) => setState(() => _searchQuery = v),
        ),
      ],
    );
  }
}
