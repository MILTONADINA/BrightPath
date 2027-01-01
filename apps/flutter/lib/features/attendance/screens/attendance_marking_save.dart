part of 'attendance_marking_body.dart';

// `setState` below is _AttendanceMarkingBodyState's OWN member, reached from a
// `part` of the very library that declares it (200-line Flutter file cap); each
// use carries a line-scoped ignore, as in attendance_marking_loader.dart.
extension _AttendanceMarkingSave on _AttendanceMarkingBodyState {
  /// The intent id for the current marks: reused while the marks and roster
  /// version are unchanged, so a retry after a lost response replays to one commit.
  String _intentForCurrentMarks() {
    final roster = _configured!;
    final digest = [
      roster.session.id,
      roster.session.rosterVersion,
      for (final e in roster.entries)
        '${e.learnerId}:${_attendance[e.learnerId]}',
    ].join('|');
    if (_intentDigest != digest || _intentId == null) {
      _intentDigest = digest;
      _intentId = const Uuid().v4();
    }
    return _intentId!;
  }

  Future<void> _save() async {
    if (_configured == null || _unmarkedCount > 0) return;
    // ignore: invalid_use_of_protected_member
    setState(() => _isSaving = true);
    try {
      final result = await AttendanceSaveService(ref).save(
        roster: _configured,
        attendance: _attendance,
        intentId: _intentForCurrentMarks(),
      );
      if (!mounted) return;
      if (result.rosterConflict != null) {
        // ignore: invalid_use_of_protected_member
        setState(() => _conflict = result.rosterConflict);
      }
      if (result.success) {
        _intentId = null;
        widget.onSaved?.call(_presentCount, _absentCount);
      }
      showAttendanceSaveSnackBar(
        context,
        result: result,
        presentCount: _presentCount,
        absentCount: _absentCount,
      );
    } finally {
      // ignore: invalid_use_of_protected_member
      if (mounted) setState(() => _isSaving = false);
    }
  }

  /// Reloads the server roster after a conflict and re-keys the kept local
  /// marks onto it; learners new to the roster stay unmarked.
  Future<void> _reloadAfterConflict() async {
    final kept = Map<String, String>.of(_attendance);
    await _loadConfigured();
    if (!mounted || _configured == null) return;
    // ignore: invalid_use_of_protected_member
    setState(() {
      _attendance = {
        for (final student in _students)
          student.id: kept[student.id] ?? attendanceUnmarked,
      };
      _conflict = null;
      _intentId = null;
    });
  }
}
