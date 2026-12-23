import 'package:dio/dio.dart';

import '../api/api_client.dart';
import 'conflict_resolution_keep_mine.dart';
import 'sync_operation.dart';

class CreateReplayConflict implements Exception {
  final String message;

  /// The server version read while refusing the replay, when one was read.
  final ServerVersion? server;

  const CreateReplayConflict(this.message, {this.server});

  @override
  String toString() => message;
}

/// Detects a stable-ID attendance create that already committed before its
/// response was lost. Replaying that stale roster could overwrite a newer edit.
/// Also the last check before any legacy replay: an overwrite intent that no
/// recorded choice covers is held, never sent (FR-020).
Future<bool> createReplayAlreadyCommitted(
  ApiClient api,
  SyncOperation operation,
) async {
  if (overwritesWithoutChoice(operation)) {
    throw const CreateReplayConflict(reviewAgainMessage);
  }
  if (operation.type != SyncOperationType.create ||
      operation.table != 'attendance_records' ||
      operation.entityId.isEmpty) {
    return false;
  }

  try {
    final response =
        await api.get<Object?>('/attendance/records/${operation.entityId}');
    if (_unwrapRecord(response.data) == null) return false;
    if (_responseMatchesOperation(response.data, operation)) return true;

    // A create-shaped payload has no server base version. If its deterministic
    // class/day id now resolves to different marks, another device may have
    // created the record after this device cached "known absent". Sending the
    // payload would make the backend's opt-in conflict check a last-write-win
    // overwrite. Preserve it as a conflict instead. A genuine edit carries a
    // base version and may continue to the backend's timestamp comparison.
    final server = serverVersionOfRecord(response.data, operation);
    if (movedSinceChoice(operation, server) ||
        !operation.data.containsKey('_base_updated_at')) {
      throw CreateReplayConflict(
        'Attendance for this class and date was created after the queued save.',
        server: server,
      );
    }
    return false;
  } on DioException catch (error) {
    if (error.response?.statusCode == 404) {
      return _checkAttendanceNaturalKey(api, operation);
    }
    rethrow;
  }
}

Future<bool> _checkAttendanceNaturalKey(
  ApiClient api,
  SyncOperation operation,
) async {
  final classId = operation.data['class_id'];
  final date = _datePart(operation.data['date']);
  if (classId is! String || classId.isEmpty || date == null) return false;
  final response = await api.get<Object?>(
    '/attendance/records',
    queryParameters: {'class_id': classId, 'date': date, 'limit': 1},
  );
  final record = _unwrapNaturalRecord(response.data);
  if (record == null) return false;
  if (_responseMatchesOperation(record, operation, requireId: false)) {
    return true;
  }
  final server = serverVersionOfRecord(record, operation);
  // Mirrors the by-id branch above: only a create-shaped payload — one with no
  // server base version — is parked here, because nothing on the device can
  // tell whether replaying it would clobber a roster created meanwhile. An
  // edit DOES carry `_base_updated_at`, and it was read from this very row
  // (fetchAttendanceSnapshot uses the same class/date lookup), so the backend's
  // timestamp comparison — not this preflight — is the authority on staleness.
  // Parking it locally strands a correction the server would have accepted, and
  // 'Use server version' then destroys it. The exception is a recorded choice
  // whose version has already moved: it goes back to review unsent.
  if (!movedSinceChoice(operation, server) &&
      operation.data.containsKey('_base_updated_at')) {
    return false;
  }
  throw CreateReplayConflict(
    'Attendance for this class and date changed after the queued save.',
    server: server,
  );
}

bool _responseMatchesOperation(
  Object? body,
  SyncOperation operation, {
  bool requireId = true,
}) {
  final record = _unwrapRecord(body);
  if (record == null) return false;
  final queued = operation.data;
  final serverDate = _datePart(record['date']);
  final queuedDate = _datePart(queued['date']);
  if ((requireId && !_sameRequiredString(record['id'], queued['id'])) ||
      !_sameRequiredString(record['class_id'], queued['class_id']) ||
      serverDate == null ||
      serverDate != queuedDate) {
    return false;
  }
  for (final field in const ['status', 'notes']) {
    if (queued.containsKey(field) &&
        !_sameValue(
          _canonicalField(field, record[field]),
          _canonicalField(field, queued[field]),
        )) {
      return false;
    }
  }
  final queuedEntries = queued['entries'];
  if (queuedEntries is List) {
    final serverEntries = record['attendance_entries'];
    if (serverEntries is! List || !_sameEntries(serverEntries, queuedEntries)) {
      return false;
    }
  }
  return true;
}

Map<dynamic, dynamic>? _unwrapNaturalRecord(Object? body) {
  Object? current = body;
  for (var depth = 0; depth < 3; depth++) {
    if (current is List) {
      if (current.isEmpty) return null;
      return current.first is Map ? current.first as Map : null;
    }
    if (current is! Map || !current.containsKey('data')) return null;
    current = current['data'];
  }
  return null;
}

Map<dynamic, dynamic>? _unwrapRecord(Object? body) {
  if (body is! Map) return null;
  if (!body.containsKey('data')) return body;
  final data = body['data'];
  return data is Map ? data : null;
}

bool _sameEntries(List<dynamic> server, List<dynamic> queued) {
  if (server.length != queued.length) return false;
  final serverStatuses = _entryStatuses(server);
  final queuedStatuses = _entryStatuses(queued);
  if (serverStatuses == null || queuedStatuses == null) return false;
  if (serverStatuses.length != queuedStatuses.length) return false;
  return queuedStatuses.entries.every(
    (entry) => serverStatuses[entry.key] == entry.value,
  );
}

Map<String, String>? _entryStatuses(List<dynamic> entries) {
  final statuses = <String, String>{};
  for (final entry in entries) {
    if (entry is! Map) return null;
    final studentId = entry['student_id'];
    final status = entry['status'];
    if (studentId is! String || status is! String) return null;
    statuses[studentId] = status;
  }
  return statuses;
}

/// Parent-record lifecycle values that both mean "the roster for this class-day
/// has been finalised", written by two different server paths: the ONLINE bulk
/// mark stamps 'completed' (attendance-mark-transaction.helper.ts) while an
/// offline submission can only ever say 'submitted' — SyncPushAttendanceDto
/// accepts nothing outside draft/submitted/approved. Compared as raw strings
/// the two vocabularies are permanently unequal, so every replay that resolves
/// to an online-created row would look "changed" and be parked as a conflict.
const _finalizedAttendanceStatuses = {'submitted', 'completed'};

Object? _canonicalField(String field, Object? value) => field == 'status' &&
        value is String &&
        _finalizedAttendanceStatuses.contains(value)
    ? 'finalized'
    : value;

bool _sameValue(Object? left, Object? right) => left == right;

bool _sameRequiredString(Object? left, Object? right) =>
    left is String && left.isNotEmpty && left == right;

String? _datePart(Object? value) =>
    value is String && value.isNotEmpty ? value.split('T').first : null;
