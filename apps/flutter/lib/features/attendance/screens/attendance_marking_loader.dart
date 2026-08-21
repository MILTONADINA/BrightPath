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
    final auth = ref.read(authProvider);
    final tenantId = auth.tenantId;
    final userId = auth.user?.id;
    final queue = ref.read(syncQueueProvider);
    try {
      final result = await loadAttendanceRoster(
        api: ref.read(apiClientProvider),
        dao: ref.read(studentsDaoProvider),
        attendanceDao: ref.read(attendanceDaoProvider),
        tenantId: tenantId,
        classId: widget.classId,
        userId: userId,
        pendingOperations: () => queue.all,
        calendarDay: ref.read(tenantClockProvider).todayIso,
      );
      if (!mounted) return;
      final currentAuth = ref.read(authProvider);
      if (currentAuth.tenantId != tenantId || currentAuth.user?.id != userId) {
        return;
      }
      // ignore: invalid_use_of_protected_member
      setState(() {
        _students = result.students;
        _attendance = {
          for (final student in _students)
            student.id: result.studentStatuses[student.id] ?? 'present',
        };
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
