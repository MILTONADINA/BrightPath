import '../../../core/offline/sync_operation.dart';
import '../../../shared/utils/uuid_validation.dart';

const _attendanceStatuses = {'present', 'absent', 'late', 'excused'};

/// Keeps an unresolved, owner-scoped attendance intent visible over an older
/// server snapshot. The cache remains the server base; only the editing view is
/// overlaid, so conflict versions are never fabricated locally.
Map<String, String> overlayPendingAttendanceStatuses({
  required Map<String, String> studentStatuses,
  required Iterable<SyncOperation> operations,
  required String tenantId,
  required String userId,
  required String classId,
  required String date,
}) {
  SyncOperation? newest;
  Map<String, String>? pendingStatuses;
  for (final operation in operations) {
    if (!_matchesOwnerDay(
          operation,
          tenantId: tenantId,
          userId: userId,
          classId: classId,
          date: date,
        ) ||
        operation.status == SyncStatus.conflicted ||
        (operation.status == SyncStatus.syncing && operation.superseded)) {
      continue;
    }
    final parsed = _parseEntries(operation.data['entries']);
    if (parsed == null || parsed.isEmpty) continue;
    if (newest == null || operation.timestamp >= newest.timestamp) {
      newest = operation;
      pendingStatuses = parsed;
    }
  }
  return {
    ...studentStatuses,
    ...?pendingStatuses,
  };
}

bool _matchesOwnerDay(
  SyncOperation operation, {
  required String tenantId,
  required String userId,
  required String classId,
  required String date,
}) =>
    operation.table == 'attendance_records' &&
    operation.type == SyncOperationType.create &&
    operation.tenantId == tenantId &&
    operation.userId == userId &&
    operation.data['class_id'] == classId &&
    _datePart(operation.data['date']) == date;

Map<String, String>? _parseEntries(Object? value) {
  if (value is! List) return null;
  final statuses = <String, String>{};
  for (final value in value) {
    if (value is! Map) return null;
    final studentId = value['student_id'];
    final status = value['status'];
    if (studentId is! String ||
        !isUuid(studentId) ||
        status is! String ||
        !_attendanceStatuses.contains(status) ||
        statuses.containsKey(studentId)) {
      return null;
    }
    statuses[studentId] = status;
  }
  return statuses;
}

String? _datePart(Object? value) =>
    value is String && value.isNotEmpty ? value.split('T').first : null;
