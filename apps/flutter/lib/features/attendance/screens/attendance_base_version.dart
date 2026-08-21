import '../../../core/api/api_client.dart';
import '../data/attendance_snapshot_cache.dart';

/// F-023: fetches today's existing attendance record's server `updated_at` for
/// [classId], so an offline edit can send it as `_base_updated_at` and the
/// backend can detect a stale-write (409) instead of silently last-write-win.
///
/// Returns null only when the server authoritatively reports no record. A
/// transport or malformed-response failure is allowed to propagate so callers
/// cannot mistake an unknown snapshot for a safe first create.
Future<AttendanceDailySnapshot?> fetchAttendanceSnapshot(
  ApiClient api,
  String classId, {
  String? calendarDay,
}) async {
  final date = calendarDay ?? DateTime.now().toIso8601String().split('T').first;
  final res = await api.get<dynamic>(
    '/attendance/records',
    queryParameters: {'class_id': classId, 'date': date},
  );
  final list = _unwrapPaginatedList(res.data);
  if (list.isEmpty) return null;
  final first = list.first;
  if (first is! Map<String, dynamic>) {
    throw const FormatException('Invalid attendance snapshot response');
  }
  final snapshot = AttendanceDailySnapshot.fromRecord(first);
  if (snapshot == null) {
    throw const FormatException('Incomplete attendance snapshot response');
  }
  return snapshot;
}

Future<String?> fetchAttendanceBaseVersion(
  ApiClient api,
  String classId, {
  String? calendarDay,
}) async =>
    (await fetchAttendanceSnapshot(
      api,
      classId,
      calendarDay: calendarDay,
    ))
        ?.baseUpdatedAt;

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
