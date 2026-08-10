part of 'attendance_marking_body.dart';

extension _AttendanceConflictRefresh on _AttendanceMarkingBodyState {
  Future<void> _refreshAcceptedConflict(SyncOperation operation) async {
    final today = DateTime.now().toIso8601String().split('T')[0];
    if (operation.data['class_id'] != widget.classId ||
        operation.data['date'] != today) {
      return;
    }
    if (!mounted) return;
    final auth = ref.read(authProvider);
    setState(() {
      _isLoadingStudents = true;
      _loadError = null;
    });
    // This deliberately bypasses the normal offline cache fallback: accepting
    // "server version" is only safe after an authoritative server response.
    final snapshot = await fetchAttendanceSnapshot(
      ref.read(apiClientProvider),
      widget.classId,
    );
    if (!mounted) return;
    final currentAuth = ref.read(authProvider);
    if (currentAuth.tenantId != auth.tenantId ||
        currentAuth.user?.id != auth.user?.id) {
      return;
    }
    setState(() {
      _attendance = {
        for (final student in _students)
          student.id: snapshot?.studentStatuses[student.id] ?? 'present',
      };
      _baseUpdatedAt = snapshot?.baseUpdatedAt;
      _isLoadingStudents = false;
    });
  }
}
