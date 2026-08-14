part of 'attendance_marking_body.dart';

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
      );
      if (!mounted) return;
      final currentAuth = ref.read(authProvider);
      if (currentAuth.tenantId != tenantId || currentAuth.user?.id != userId) {
        return;
      }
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
        setState(() {
          _isLoadingStudents = false;
          _loadError = error.toString();
        });
      }
    }
  }
}
