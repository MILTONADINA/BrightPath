import '../../../core/offline/sync_attendance_commit.dart';
import 'attendance_bulk_batches.dart';

typedef AttendanceBulkPost = Future<Object?> Function(
  String path,
  Map<String, dynamic> body,
);

final class AttendanceOnlineSaveAttempt {
  final Object? error;
  final int committedBatchCount;
  final AttendanceReplayAnchor? replayAnchor;
  final bool mismatchedRecordIdentity;

  const AttendanceOnlineSaveAttempt({
    required this.error,
    required this.committedBatchCount,
    required this.replayAnchor,
    required this.mismatchedRecordIdentity,
  });

  bool get completed => error == null;

  bool get hasUnanchoredPartialCommit =>
      !completed &&
      committedBatchCount > 0 &&
      (replayAnchor == null || mismatchedRecordIdentity);
}

Future<AttendanceOnlineSaveAttempt> postAttendanceBatches({
  required AttendanceBulkPost post,
  required String classId,
  required String date,
  required Map<String, List<String>> idsByStatus,
}) async {
  var committed = 0;
  String? recordId;
  AttendanceReplayAnchor? latestAnchor;
  var mismatchedIdentity = false;
  try {
    for (final group in idsByStatus.entries) {
      for (final studentIds in attendanceBulkBatches(group.value)) {
        final response = await post('/attendance/records/bulk', {
          'classId': classId,
          'date': date,
          'studentIds': studentIds,
          'status': group.key,
        });
        committed++;
        final anchor = attendanceReplayAnchorFromBulkResponse(response);
        if (anchor == null) {
          latestAnchor = null;
        } else if (recordId != null && recordId != anchor.recordId) {
          latestAnchor = null;
          mismatchedIdentity = true;
        } else {
          recordId = anchor.recordId;
          latestAnchor = anchor;
        }
      }
    }
    return AttendanceOnlineSaveAttempt(
      error: null,
      committedBatchCount: committed,
      replayAnchor: latestAnchor,
      mismatchedRecordIdentity: mismatchedIdentity,
    );
  } catch (error) {
    return AttendanceOnlineSaveAttempt(
      error: error,
      committedBatchCount: committed,
      replayAnchor: latestAnchor,
      mismatchedRecordIdentity: mismatchedIdentity,
    );
  }
}
