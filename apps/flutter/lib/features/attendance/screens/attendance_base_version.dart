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
  required String calendarDay,
}) async {
  final res = await api.get<dynamic>(
    '/attendance/records',
    queryParameters: {'class_id': classId, 'date': calendarDay},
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
  required String calendarDay,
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
///
/// A shape none of the three branches match is UNKNOWN, never "no record".
/// Returning empty here made a 200 with a drifted envelope (or an HTML/proxy
/// body) indistinguishable from a class that has not been marked: the conflict
/// refresh repainted every pupil 'present' with a null `_base_updated_at`, and
/// the backend skips conflict detection entirely when the base version is
/// absent (`sync-upsert.helpers.ts`: `if (!serverUpdatedAt || !baseUpdatedAt)
/// return;`), so the next save overwrote the server record. The sibling
/// decoders throw for the same reason (`grade_page_decoder.dart`,
/// `clinic_visit_page.dart`).
List<dynamic> _unwrapPaginatedList(dynamic body) {
  if (body is List) return body;
  if (body is Map) {
    final data = body['data'];
    if (data is List) return data;
    if (data is Map && data['data'] is List) return data['data'] as List;
  }
  throw const FormatException('attendance records response has no data list');
}
