import '../api/api_client.dart';
import 'offline_error.dart';

/// Marker stamped onto every cached `/classes` row: `false` means the backend's
/// attendance ownership check would REFUSE this class for the signed-in user.
///
/// `GET /classes` is tenant-scoped only, so the attendance picker offered every
/// class in the school. The bulk write is the opposite: a plain teacher may only
/// mark a class she is assigned to (backend `assertCanMarkClass`). Tapping a
/// colleague's class therefore produced a raw 403 online and — far worse —
/// offline it accepted the register, queued it, and dead-lettered it on
/// reconnect, losing a whole day's marks for that class.
const attendanceMarkableKey = '_attendance_markable';

/// Whether a cached class row may be offered for attendance marking.
///
/// An absent marker is unknown authority and therefore not writable. Every live
/// load stamps an explicit value, including privileged callers.
bool isAttendanceMarkable(Map<String, dynamic> row) =>
    row[attendanceMarkableKey] == true;

/// Return [rows] stamped with [attendanceMarkableKey].
///
/// Called before the shared `/classes` snapshot is cached so the OFFLINE class
/// list tells the same truth as the online one — the offline path is exactly
/// where an unmarkable class costs a day of attendance. Rows are copied rather
/// than mutated: the caller's decoded payload is not this helper's to edit.
Future<List<Map<String, dynamic>>> annotateAttendanceMarkable({
  required ApiClient api,
  required List<Map<String, dynamic>> rows,
  required String? userId,
}) async {
  if (rows.isEmpty) return rows;
  if (userId == null || userId.isEmpty) {
    return [
      for (final row in rows) {...row, attendanceMarkableKey: false},
    ];
  }
  final markable = await markableAttendanceClassIds(api);
  return <Map<String, dynamic>>[
    for (final row in rows)
      {
        ...row,
        attendanceMarkableKey:
            markable?.contains(row['id']?.toString()) == true,
      },
  ];
}

/// The class ids authorized by the backend's canonical attendance write guard,
/// or null when that authority feed is unavailable or malformed. The client
/// deliberately contains no homeroom/section/subject role rules of its own.
Future<Set<String>?> markableAttendanceClassIds(ApiClient api) async {
  try {
    const pageSize = 100;
    final ids = <String>{};
    String? cursor;
    for (var read = 0; read < 1000; read += 1) {
      final response = await api.get<dynamic>(
        '/attendance/markable-classes',
        queryParameters: {
          'limit': pageSize,
          if (cursor != null) 'cursor': cursor,
        },
      );
      // The envelope's `data` is one LIVE_KEYSET page: `data` and `meta`.
      final envelope = response.data;
      final page = envelope is Map ? envelope['data'] : null;
      if (page is! Map || page['data'] is! List || page['meta'] is! Map) {
        return null;
      }
      for (final item in page['data'] as List) {
        if (item is! Map) return null;
        final id = item['id'];
        if (id is! String || id.isEmpty) return null;
        ids.add(id);
      }
      final meta = page['meta'] as Map;
      if (meta['hasMore'] != true) return ids;
      final next = meta['nextCursor'];
      if (next is! String || next.isEmpty) return null;
      cursor = next;
    }
    return null;
  } on Object catch (error) {
    // Connectivity failures belong to the caller's offline fallback.
    if (isOfflineDioError(error)) rethrow;
    return null;
  }
}
