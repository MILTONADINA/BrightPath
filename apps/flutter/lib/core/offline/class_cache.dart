import 'dart:convert';

import 'package:drift/drift.dart';

import '../api/api_client.dart';
import '../api/self_scope.dart';
import '../api/snapshot_materialization_limit.dart';
import '../database/app_database.dart';
import '../database/daos/classes_dao.dart';
import 'attendance_class_scope.dart';
import 'offline_error.dart';

/// Load the one canonical `/classes` feed for attendance and grade entry.
///
/// Sharing this helper prevents the two screens from drifting back to separate
/// network-only implementations that both strand a teacher in an offline room.
///
/// [roles] (expanded) and [userId] identify the signed-in user so each row can
/// be stamped with whether the attendance write path would accept it. Both
/// callers pass them because the snapshot they share is replaced wholesale by
/// whichever screen refreshed last — annotating in only one of them would let
/// the other overwrite the marker and hand the offline picker back its lie.
Future<List<Map<String, dynamic>>> loadClassesOfflineFirst({
  required ApiClient api,
  required ClassesDao dao,
  required String? tenantId,
  String? userId,
  String? organizationId,
  bool Function()? requestIsCurrent,
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
  try {
    const pageSize = 100;
    final rows = <Map<String, dynamic>>[];
    var page = 1;
    while (true) {
      final response = await api.get<dynamic>(
        '/classes',
        queryParameters: {'page': page, 'limit': pageSize},
      );
      final body = response.data;
      final pageRows = unwrapList(body);
      assertSnapshotMaterializationWithinLimit(
        snapshotName: 'Class directory',
        currentRows: rows.length,
        incomingRows: pageRows.length,
        maxRows: maxRows,
      );
      rows.addAll(pageRows);
      final meta = body is Map ? body['meta'] : null;
      if (meta is! Map || meta['hasMore'] != true) break;
      page += 1;
    }
    final scoped = await annotateAttendanceMarkable(
      api: api,
      rows: rows,
      userId: userId,
    );
    if (tenantId != null &&
        userId != null &&
        (requestIsCurrent?.call() ?? true)) {
      await cacheClassRows(
        dao,
        tenantId,
        scoped,
        userId: userId,
        organizationId: organizationId,
        writeIsCurrent: requestIsCurrent,
      );
    }
    return scoped;
  } on Object catch (error) {
    if (tenantId != null && isOfflineDioError(error)) {
      final cached = await readCachedClasses(
        dao,
        tenantId,
        userId: userId,
        organizationId: organizationId,
      );
      if (cached.isNotEmpty) return cached;
    }
    rethrow;
  }
}

Future<void> cacheClassRows(
  ClassesDao dao,
  String tenantId,
  List<Map<String, dynamic>> rows, {
  required String userId,
  String? organizationId,
  bool Function()? writeIsCurrent,
}) async {
  final syncedAt = DateTime.now().toUtc();
  final companions = <CachedClassesCompanion>[
    for (final row in rows)
      if ((row['id']?.toString() ?? '').isNotEmpty)
        CachedClassesCompanion(
          id: Value(
            _classCacheId(userId, organizationId, row['id'].toString()),
          ),
          data: Value(jsonEncode(row)),
          tenantId: Value(tenantId),
          syncedAt: Value(syncedAt),
        ),
  ];
  await dao.replaceForTenantScope(
    tenantId,
    _classCachePrefix(userId, organizationId),
    companions,
    writeIsCurrent: writeIsCurrent,
  );
}

Future<List<Map<String, dynamic>>> readCachedClasses(
  ClassesDao dao,
  String tenantId, {
  String? userId,
  String? organizationId,
}) async {
  if (userId == null || userId.isEmpty) return const [];
  final cached = await dao.getAllForTenant(tenantId);
  final rows = <Map<String, dynamic>>[];
  for (final row in cached) {
    if (!row.id.startsWith(_classCachePrefix(userId, organizationId))) continue;
    try {
      rows.add(jsonDecode(row.data) as Map<String, dynamic>);
    } catch (_) {
      // One damaged row must not hide all usable classes from an offline user.
    }
  }
  return rows;
}

String _classCachePrefix(String userId, String? organizationId) =>
    '${_scopeToken(userId)}::'
    '${_scopeToken(organizationId ?? 'no-organization')}::';
String _classCacheId(String userId, String? organizationId, String id) =>
    '${_classCachePrefix(userId, organizationId)}$id';
String _scopeToken(String value) =>
    base64Url.encode(utf8.encode(value)).replaceAll('=', '');
