part of 'attendance_marking_body.dart';

// `setState` below is _AttendanceMarkingBodyState's OWN member, reached from a
// `part` of the very library that declares it — the split exists only to respect
// the 200-line Flutter file cap. The analyzer's protected rule is keyed on
// "instance member of a subclass of State" and cannot see that an extension in
// the same library qualifies, so each use carries a line-scoped ignore. Nothing
// outside this library gains access; do NOT widen to ignore_for_file or
// analysis_options.yaml.
extension _AttendanceConflictRefresh on _AttendanceMarkingBodyState {
  Future<void> _refreshAcceptedConflict(SyncOperation operation) async {
    final loadedCalendarDay = _loadedCalendarDay;
    // Conflict acceptance belongs to the same edit session as load/save. A
    // second "today" read after midnight would ignore day D's accepted server
    // version or fetch D+1 into D's editor (INV-TIME-003).
    if (loadedCalendarDay == null) return;
    if (operation.data['class_id'] != widget.classId ||
        operation.data['date'] != loadedCalendarDay) {
      return;
    }
    if (!mounted) return;
    final auth = ref.read(authProvider);
    // ignore: invalid_use_of_protected_member
    setState(() {
      _isLoadingStudents = true;
      _loadError = null;
    });
    try {
      // This deliberately bypasses the normal offline cache fallback: accepting
      // "server version" is only safe after an authoritative server response.
      final snapshot = await fetchAttendanceSnapshot(
        ref.read(apiClientProvider),
        widget.classId,
        calendarDay: loadedCalendarDay,
      );
      if (!mounted) return;
      final currentAuth = ref.read(authProvider);
      if (currentAuth.tenantId != auth.tenantId ||
          currentAuth.user?.id != auth.user?.id) {
        return;
      }
      // ignore: invalid_use_of_protected_member
      setState(() {
        // FR-008/FR-012: a learner the accepted server version does not mark
        // stays UNMARKED; it is never defaulted to present.
        _attendance = attendanceMarksFromServer(
          _students,
          snapshot?.studentStatuses ?? const {},
        );
        _baseUpdatedAt = snapshot?.baseUpdatedAt;
        _isLoadingStudents = false;
      });
    } catch (error) {
      // The failure must still reach the conflict sheet so the queued write is
      // NOT discarded (the rejected local value is still the only durable copy)
      // — but this screen turned the spinner on, so this screen owns turning it
      // off. Without the reset, `build` short-circuits on `_isLoadingStudents`
      // forever and the Retry in the error state is unreachable.
      debugPrint('[Attendance] Conflict refresh failed: $error');
      if (mounted) {
        // ignore: invalid_use_of_protected_member
        setState(() {
          _isLoadingStudents = false;
          _loadError = error.toString();
        });
      }
      rethrow;
    }
  }
}
