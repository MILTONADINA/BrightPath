part of 'attendance_marking_body.dart';

// `setState` below is _AttendanceMarkingBodyState's OWN member, reached from a
// `part` of the very library that declares it — the split exists only to respect
// the 200-line Flutter file cap. The analyzer's protected rule is keyed on
// "instance member of a subclass of State" and cannot see that an extension in
// the same library qualifies, so each use carries a line-scoped ignore. Nothing
// outside this library gains access; do NOT widen to ignore_for_file or
// analysis_options.yaml.
extension _AttendanceMarkingLoader on _AttendanceMarkingBodyState {
  Future<void> _loadStudents() async {
    _loadedCalendarDay = null;
    final auth = ref.read(authProvider);
    final tenantId = auth.tenantId;
    final userId = auth.user?.id;
    final queue = ref.read(syncQueueProvider);
    try {
      // Resolve the tenant day once for this entire editor session; the load
      // result carries the same value through save and refresh (INV-TIME-003).
      final calendarDay = ref.read(tenantClockProvider).todayIso;
      final result = await loadAttendanceRoster(
        api: ref.read(apiClientProvider),
        dao: ref.read(studentsDaoProvider),
        attendanceDao: ref.read(attendanceDaoProvider),
        tenantId: tenantId,
        classId: widget.classId,
        userId: userId,
        pendingOperations: () => queue.all,
        calendarDay: calendarDay,
      );
      if (!mounted) return;
      final currentAuth = ref.read(authProvider);
      if (currentAuth.tenantId != tenantId || currentAuth.user?.id != userId) {
        return;
      }
      // ignore: invalid_use_of_protected_member
      setState(() {
        _students = result.students;
        _loadedCalendarDay = result.calendarDay;
      });
      final register = _register;
      if (register != null) return await _openRegister(register, result);
      await _loadConfigured();
      if (!mounted) return;
      final server = {
        for (final e in _configured?.entries ?? const <ConfiguredRosterEntry>[])
          e.learnerId: appStatusFromWire(e.status),
      };
      // ignore: invalid_use_of_protected_member
      setState(() {
        // FR-002: every learner starts unmarked; only a mark the server already
        // holds on this roster is shown. Nothing defaults to present.
        _attendance = {
          for (final student in _students)
            student.id: server[student.id] ?? attendanceUnmarked,
        };
        _isLoadingStudents = false;
      });
    } catch (error) {
      debugPrint('[Attendance] Failed to load students: $error');
      if (mounted) {
        // ignore: invalid_use_of_protected_member
        setState(() {
          _isLoadingStudents = false;
          _loadError = error.toString();
        });
      }
    }
  }

  /// Opens the configured session and reads its complete roster. Any refusal
  /// is shown as it is and disables save; there is no legacy fallback.
  Future<void> _loadConfigured() async {
    final day = _loadedCalendarDay;
    if (day == null) return;
    String? notice;
    ConfiguredAttendanceRoster? roster;
    if (!ref.read(isOnlineProvider)) {
      notice = attendanceOfflineSaveRefusedMessage;
    } else {
      final api = ref.read(apiClientProvider);
      try {
        roster = await loadConfiguredAttendanceRoster(
          get: configuredGetFrom(api),
          post: configuredPostFrom(api),
          classId: widget.classId,
          sessionDate: day,
          openIntentId: const Uuid().v4(),
          configuredSessionId: widget.configuredSessionId,
        );
        final rosterIds = {for (final e in roster.entries) e.learnerId};
        final listed = {for (final s in _students) s.id};
        if (rosterIds.length != listed.length ||
            !listed.containsAll(rosterIds)) {
          notice = 'The class list differs from the attendance roster on the '
              'server. Reload the class before marking.';
        }
      } on ConfiguredRosterRefusal catch (refusal) {
        notice = refusal.message;
      }
    }
    if (!mounted) return;
    // ignore: invalid_use_of_protected_member
    setState(() {
      _configured = notice == null ? roster : null;
      _configuredError = notice;
    });
  }

  Widget _buildErrorState() {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.error_outline,
            size: 48,
            color: Theme.of(context).colorScheme.error,
          ),
          const SizedBox(height: 16),
          Text(context.l10n.failedLoadStudents),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () {
              // ignore: invalid_use_of_protected_member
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
