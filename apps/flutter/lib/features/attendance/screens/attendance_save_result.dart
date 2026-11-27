import '../data/attendance_configured_commit.dart';

class AttendanceSaveResult {
  final bool success;

  /// Always false: offline saves are refused (FR-002), never queued.
  final bool savedOffline;
  final String? errorMessage;

  /// Set when the server roster changed; the local intent is kept for review.
  final AttendanceCommitIntent? rosterConflict;

  const AttendanceSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
    this.rosterConflict,
  });
}
