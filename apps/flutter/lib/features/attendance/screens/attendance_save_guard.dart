/// An empty roster cannot produce a write. Failing before the online batch loop
/// prevents a malformed roster response from looking like a successful save.
const attendanceReplayEntryLimit = 500;

String? attendanceSaveRosterError(int studentCount) {
  if (studentCount == 0) {
    return 'No students are available to mark. Reload this class before saving.';
  }
  if (studentCount > attendanceReplayEntryLimit) {
    return 'This roster has more than $attendanceReplayEntryLimit students and '
        'cannot be saved safely offline. Reconnect before marking it.';
  }
  return null;
}
