import 'attendance_roster_conflict_model.dart';

class AttendanceSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  /// Server-issued effect id of a confirmed configured-session commit.
  final String? effectId;

  /// A typed roster conflict; the teacher's marks are kept for review.
  final AttendanceRosterConflict? rosterConflict;

  const AttendanceSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
    this.effectId,
    this.rosterConflict,
  });
}
