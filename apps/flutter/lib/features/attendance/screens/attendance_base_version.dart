import 'package:flutter/foundation.dart';

import '../../../core/api/api_client.dart';

/// F-023: fetches today's existing attendance record's server `updated_at` for
/// [classId], so an offline edit can send it as `_base_updated_at` and the
/// backend can detect a stale-write (409) instead of silently last-write-win.
///
/// Best-effort: returns null when no record exists yet or the lookup fails (a
/// first offline create has no base version to compare against).
Future<String?> fetchAttendanceBaseVersion(
  ApiClient api,
  String classId,
) async {
  try {
    final date = DateTime.now().toIso8601String().split('T')[0];
    final res = await api.get<dynamic>(
      '/attendance/records',
      queryParameters: {'class_id': classId, 'date': date},
    );
    final body = res.data;
    final list = _unwrapPaginatedList(body);
    if (list.isEmpty) return null;
    final rec = list.first as Map<String, dynamic>;
    return rec['updated_at']?.toString();
  } catch (e) {
    debugPrint('[Attendance] base-version fetch skipped: $e');
    return null;
  }
}

/// Unwraps GET /attendance/records: the service returns `{data, meta}` and
/// the global ResponseInterceptor wraps that again, so the rows live at
/// `body.data.data`. The old single-level unwrap always saw a Map (not a
/// List) at `body.data` and returned empty — the base version was never
/// captured and offline stale-writes were silently last-write-wins instead
/// of 409-detected. Bare-list and single-envelope shapes stay supported.
List<dynamic> _unwrapPaginatedList(dynamic body) {
  if (body is List) return body;
  if (body is Map) {
    final data = body['data'];
    if (data is List) return data;
    if (data is Map && data['data'] is List) return data['data'] as List;
  }
  return const <dynamic>[];
}
