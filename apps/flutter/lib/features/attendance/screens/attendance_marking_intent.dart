part of 'attendance_marking_body.dart';

// Same library as _AttendanceMarkingBodyState, as in the other parts.
extension _AttendanceMarkingIntent on _AttendanceMarkingBodyState {
  /// Null unless the release profile admits attendance intents; the shipped
  /// gate admits nothing, and the screen then commits online as before.
  AttendanceIntentRegister? _createRegister() {
    final gate = ref.read(intentReleaseGateProvider);
    if (!gate.admits(IntentOperationId.attendanceUpsert)) return null;
    return AttendanceIntentRegister(
      context: ref.read(intentSaveContextProvider),
      store: ref.read(intentStoreProvider),
      database: ref.read(appDatabaseProvider),
      classId: widget.classId,
      onChanged: () {
        // ignore: invalid_use_of_protected_member
        if (mounted) setState(() {});
      },
    );
  }

  /// Shows the register as read, with any kept marks over it.
  Future<void> _openRegister(
    AttendanceIntentRegister register,
    AttendanceRosterLoad load,
  ) async {
    await register.open(
      day: load.calendarDay,
      recordId: load.recordId,
      baseUpdatedAt: load.baseUpdatedAt,
    );
    if (!mounted) return;
    final kept = register.keptMarks;
    // ignore: invalid_use_of_protected_member
    setState(() {
      _attendance = {
        for (final student in _students)
          student.id: kept[student.id] ??
              load.studentStatuses[student.id] ??
              attendanceUnmarked,
      };
      _isLoadingStudents = false;
    });
  }

  Future<void> _saveAsIntent(AttendanceIntentRegister register) async {
    if (_isSaving || register.locked || _unmarkedCount > 0) return;
    // ignore: invalid_use_of_protected_member
    setState(() => _isSaving = true);
    try {
      final result = await register.save({
        for (final student in _students) student.id: _attendance[student.id]!,
      });
      if (!mounted) return;
      if (result.success && !result.savedOffline) {
        widget.onSaved?.call(_presentCount, _absentCount);
        showAttendanceSaveSnackBar(
          context,
          result: const AttendanceSaveResult(success: true),
          presentCount: _presentCount,
          absentCount: _absentCount,
        );
      } else if (!result.success && register.notice == null) {
        // Refused before anything was kept: say why.
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(result.errorMessage!)),
        );
      }
    } finally {
      // ignore: invalid_use_of_protected_member
      if (mounted) setState(() => _isSaving = false);
    }
  }
}
