import '../api/api_client.dart';
import '../api/snapshot_materialization_limit.dart';
import '../database/daos/classes_dao.dart';
import 'class_cache.dart';
import 'offline_error.dart';

/// Cache scope of the attendance class list. It keeps it apart from the class
/// list of the grade screens, which replaces its own scope wholesale.
const attendanceClassCache = 'attendance';

/// The classes the signed-in person may mark (feature 31 FR-040), from
/// `GET /attendance/markable-classes` alone. The backend filters that list with
/// the rule the commit applies, so the app holds no role or assignment rule of
/// its own and never reads the role-gated class list.
///
/// A malformed answer offers no class and replaces the saved copy. A refusal is
/// an error, not an empty list. Offline, the list last saved for this person and
/// school is used.
Future<List<Map<String, dynamic>>> loadAttendanceClasses({
  required ApiClient api,
  required ClassesDao dao,
  required String? tenantId,
  required String? userId,
  String? organizationId,
  bool Function()? requestIsCurrent,
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
  if (tenantId == null || userId == null || userId.isEmpty) return const [];
  try {
    final rows = await readMarkableClasses(api, maxRows: maxRows) ??
        const <Map<String, dynamic>>[];
    if (requestIsCurrent?.call() ?? true) {
      await cacheClassRows(
        dao,
        tenantId,
        rows,
        userId: userId,
        organizationId: organizationId,
        purpose: attendanceClassCache,
        writeIsCurrent: requestIsCurrent,
      );
    }
    return rows;
  } on Object catch (error) {
    if (isOfflineDioError(error)) {
      final cached = await readCachedClasses(
        dao,
        tenantId,
        userId: userId,
        organizationId: organizationId,
        purpose: attendanceClassCache,
      );
      if (cached.isNotEmpty) return cached;
    }
    rethrow;
  }
}

/// Every page of the list, or null when an answer is not the declared page of
/// classes. Each row carries `id`, `name`, `code` and `capacity`.
Future<List<Map<String, dynamic>>?> readMarkableClasses(
  ApiClient api, {
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
  final rows = <Map<String, dynamic>>[];
  String? cursor;
  while (true) {
    final response = await api.get<dynamic>(
      '/attendance/markable-classes',
      queryParameters: {'limit': 100, if (cursor != null) 'cursor': cursor},
    );
    // The envelope's `data` is one LIVE_KEYSET page: `data` and `meta`.
    final envelope = response.data;
    final page = envelope is Map ? envelope['data'] : null;
    if (page is! Map || page['data'] is! List || page['meta'] is! Map) {
      return null;
    }
    final items = page['data'] as List;
    assertSnapshotMaterializationWithinLimit(
      snapshotName: 'Attendance class list',
      currentRows: rows.length,
      incomingRows: items.length,
      maxRows: maxRows,
    );
    for (final item in items) {
      final row = _classRow(item);
      if (row == null) return null;
      rows.add(row);
    }
    final meta = page['meta'] as Map;
    if (meta['hasMore'] != true) return rows;
    final next = meta['nextCursor'];
    // A page that promises more must say where it starts, and must hold rows.
    if (next is! String || next.isEmpty || items.isEmpty) return null;
    cursor = next;
  }
}

Map<String, dynamic>? _classRow(Object? item) {
  if (item is! Map) return null;
  final id = item['id'];
  final name = item['name'];
  final code = item['code'];
  final capacity = item['capacity'];
  if (id is! String || id.isEmpty || name is! String) return null;
  if (code is! String? || capacity is! num?) return null;
  return {'id': id, 'name': name, 'code': code, 'capacity': capacity};
}
