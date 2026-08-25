import '../../../core/offline/sync_attendance_commit.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_payloads.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../shared/utils/uuid_validation.dart';

typedef AttendanceEnqueue = Future<void> Function(SyncOperation operation);

Future<void> enqueueAttendanceOffline({
  required AttendanceEnqueue enqueue,
  required String classId,
  required String date,
  required Map<String, String> statuses,
  required String? baseUpdatedAt,
  required SyncOwnerScope owner,
  required AttendanceReplayAnchor? replayAnchor,
}) async {
  await enqueue(
    buildAttendanceOfflineOperation(
      classId: classId,
      date: date,
      statuses: statuses,
      baseUpdatedAt: baseUpdatedAt,
      owner: owner,
      replayAnchor: replayAnchor,
    ),
  );
}

SyncOperation buildAttendanceOfflineOperation({
  required String classId,
  required String date,
  required Map<String, String> statuses,
  required String? baseUpdatedAt,
  required SyncOwnerScope owner,
  AttendanceReplayAnchor? replayAnchor,
}) {
  if (!isUuid(classId)) {
    throw StateError(
      'Cannot save attendance — reload the class and try again.',
    );
  }
  final studentStatuses = {
    for (final entry in statuses.entries)
      if (isUuid(entry.key)) entry.key: entry.value,
  };
  if (studentStatuses.isEmpty) {
    throw StateError(
      'No valid students to save — reload the class roster and retry.',
    );
  }
  return SyncPayloads.attendanceOp(
    classId: classId,
    date: date,
    studentStatuses: studentStatuses,
    tenantId: owner.tenantId,
    userId: owner.userId,
    recordId: replayAnchor?.recordId,
    baseUpdatedAt: replayAnchor?.baseUpdatedAt ?? baseUpdatedAt,
  );
}
