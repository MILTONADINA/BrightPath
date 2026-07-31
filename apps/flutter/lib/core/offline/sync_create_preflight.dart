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
    return _responseContainsRecord(response.data);
  } on DioException catch (error) {
    if (error.response?.statusCode == 404) return false;
    rethrow;
  }
}

bool _responseContainsRecord(Object? body) {
  if (body == null) return false;
  if (body is Map && body.containsKey('data')) return body['data'] != null;
  return true;
}
