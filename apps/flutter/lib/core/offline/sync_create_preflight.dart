import 'package:dio/dio.dart';

import '../api/api_client.dart';
import 'sync_operation.dart';

/// Detects a stable-ID attendance create that already committed before its
/// response was lost. Replaying that stale roster could overwrite a newer edit.
Future<bool> createReplayAlreadyCommitted(
  ApiClient api,
  SyncOperation operation,
) async {
  if (operation.type != SyncOperationType.create ||
      operation.table != 'attendance_records' ||
      operation.entityId.isEmpty) {
    return false;
  }

  try {
    final response =
        await api.get<Object?>('/attendance/records/${operation.entityId}');
    return _responseMatchesOperation(response.data, operation);
  } on DioException catch (error) {
    if (error.response?.statusCode == 404) return false;
    rethrow;
  }
}

bool _responseMatchesOperation(Object? body, SyncOperation operation) {
  final record = _unwrapRecord(body);
  if (record == null) return false;
  final queued = operation.data;
  final serverDate = _datePart(record['date']);
  final queuedDate = _datePart(queued['date']);
  if (!_sameRequiredString(record['id'], queued['id']) ||
      !_sameRequiredString(record['class_id'], queued['class_id']) ||
      serverDate == null ||
      serverDate != queuedDate) {
    return false;
  }
  for (final field in const ['status', 'notes']) {
    if (queued.containsKey(field) &&
        !_sameValue(record[field], queued[field])) {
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

bool _sameValue(Object? left, Object? right) => left == right;

bool _sameRequiredString(Object? left, Object? right) =>
    left is String && left.isNotEmpty && left == right;

String? _datePart(Object? value) =>
    value is String && value.isNotEmpty ? value.split('T').first : null;
