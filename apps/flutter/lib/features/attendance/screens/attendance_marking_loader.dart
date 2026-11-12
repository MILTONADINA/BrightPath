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
        // FR-012: no default-present. A learner without a server mark stays
        // UNMARKED (absent from the map) until the teacher marks them.
        _attendance = attendanceMarksFromServer(
          _students,
          result.studentStatuses,
        );
        _baseUpdatedAt = result.baseUpdatedAt;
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
}
